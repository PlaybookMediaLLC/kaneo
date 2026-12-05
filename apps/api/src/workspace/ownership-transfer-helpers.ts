import { sendWorkspaceOwnershipTransferEmail } from "@kaneo/email";
import { and, desc, eq, gt, inArray, isNull, lte, or } from "drizzle-orm";
import {
  apikeyTable,
  userTable,
  workspaceOwnershipTransferTable,
} from "../database/schema";
import { ApiError } from "../errors/api-error";
import createNotification from "../notification/controllers/create-notification";
import type { DbOrTx } from "../project-access/db-or-tx";
import { isOwnerRole as projectIsOwnerRole } from "../project-access/is-owner-role";
import { isBanActive } from "../utils/user-ban";

export type OwnershipTransferRow =
  typeof workspaceOwnershipTransferTable.$inferSelect;

export type LockedMember = { userId: string; role: string };

export type TransferUserRecord = {
  id: string;
  name: string;
  email: string;
  locale: string | null;
  banned: boolean | null;
  banExpires: Date | null;
  isAnonymous: boolean | null;
};

export type OwnershipTransferParty = {
  id: string;
  name: string;
  email: string;
};

export type OwnershipTransferDto = {
  id: string;
  workspaceId: string;
  fromUserId: string | null;
  toUserId: string | null;
  fromUser: OwnershipTransferParty | null;
  toUser: OwnershipTransferParty | null;
  status: "pending" | "accepted" | "declined" | "canceled" | "expired";
  revokeOldOwnerTokens: boolean;
  expiresAt: Date;
  createdAt: Date;
  resolvedAt: Date | null;
};

export type SanitizedApiKeyDto = {
  id: string;
  name: string | null;
  start: string | null;
  createdAt: Date;
  lastRequest: Date | null;
  expiresAt: Date | null;
};

const MAX_ACTIVE_API_KEYS_LIST = 100;

/** Comma-split safe check for whether a member role string grants workspace ownership. */
export function isOwnerRole(role: string | null | undefined): boolean {
  return projectIsOwnerRole(role);
}

/**
 * Cancel any pending ownership transfer involving `userId` (as initiator or recipient).
 * Pass `workspaceId = null` to cancel across all workspaces (e.g. account deletion).
 */
export async function cancelPendingOwnershipTransfersForUser(
  dbOrTx: DbOrTx,
  workspaceId: string | null,
  userId: string,
): Promise<number> {
  const now = new Date();
  const userMatch = or(
    eq(workspaceOwnershipTransferTable.fromUserId, userId),
    eq(workspaceOwnershipTransferTable.toUserId, userId),
  );
  const condition =
    workspaceId === null
      ? and(eq(workspaceOwnershipTransferTable.status, "pending"), userMatch)
      : and(
          eq(workspaceOwnershipTransferTable.workspaceId, workspaceId),
          eq(workspaceOwnershipTransferTable.status, "pending"),
          userMatch,
        );

  const canceled = await dbOrTx
    .update(workspaceOwnershipTransferTable)
    .set({ status: "canceled", resolvedAt: now })
    .where(condition)
    .returning({ id: workspaceOwnershipTransferTable.id });

  return canceled.length;
}

/** Mark expired pending ownership transfers for a workspace so the partial unique index stays clear. */
export async function expireStaleOwnershipTransfers(
  dbOrTx: DbOrTx,
  workspaceId: string,
  now = new Date(),
): Promise<number> {
  const expired = await dbOrTx
    .update(workspaceOwnershipTransferTable)
    .set({ status: "expired", resolvedAt: now })
    .where(
      and(
        eq(workspaceOwnershipTransferTable.workspaceId, workspaceId),
        eq(workspaceOwnershipTransferTable.status, "pending"),
        lte(workspaceOwnershipTransferTable.expiresAt, now),
      ),
    )
    .returning({ id: workspaceOwnershipTransferTable.id });

  return expired.length;
}

export function buildOwnershipTransferConfirmUrl(workspaceId: string): string {
  const base = (
    process.env.KANEO_CLIENT_URL || "http://localhost:5173"
  ).replace(/\/$/, "");
  return `${base}/dashboard/settings/workspace/general?workspaceId=${encodeURIComponent(workspaceId)}`;
}

/**
 * List sanitized active API keys owned by `userId`.
 * Better Auth 1.6+ stores ownership in `reference_id` (`user_id` may be NULL).
 */
export async function listSanitizedActiveApiKeys(
  dbOrTx: DbOrTx,
  userId: string,
  now = new Date(),
): Promise<SanitizedApiKeyDto[]> {
  return dbOrTx
    .select({
      id: apikeyTable.id,
      name: apikeyTable.name,
      start: apikeyTable.start,
      createdAt: apikeyTable.createdAt,
      lastRequest: apikeyTable.lastRequest,
      expiresAt: apikeyTable.expiresAt,
    })
    .from(apikeyTable)
    .where(
      and(
        eq(apikeyTable.referenceId, userId),
        or(isNull(apikeyTable.enabled), eq(apikeyTable.enabled, true)),
        or(isNull(apikeyTable.expiresAt), gt(apikeyTable.expiresAt, now)),
      ),
    )
    .orderBy(desc(apikeyTable.createdAt), desc(apikeyTable.id))
    .limit(MAX_ACTIVE_API_KEYS_LIST);
}

export async function loadTransferUsersByIds(
  tx: DbOrTx,
  userIds: string[],
): Promise<Map<string, TransferUserRecord>> {
  const rows = await tx
    .select({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      locale: userTable.locale,
      banned: userTable.banned,
      banExpires: userTable.banExpires,
      isAnonymous: userTable.isAnonymous,
    })
    .from(userTable)
    .where(inArray(userTable.id, userIds))
    .limit(userIds.length);
  return new Map(rows.map((row) => [row.id, row]));
}

export function validateTargetAccount(
  targetUser: TransferUserRecord | undefined,
): void {
  if (!targetUser) {
    throw new ApiError(404, {
      code: "MEMBER_NOT_FOUND",
      message: "Target user not found",
    });
  }
  if (isBanActive(targetUser)) {
    throw new ApiError(400, {
      code: "TARGET_USER_BANNED",
      message: "Cannot transfer ownership to a banned user",
    });
  }
  if (targetUser.isAnonymous) {
    throw new ApiError(400, {
      code: "TARGET_USER_ANONYMOUS",
      message: "Cannot transfer ownership to an anonymous user",
    });
  }
}

export async function lockTransferRow(
  tx: DbOrTx,
  workspaceId: string,
  transferId: string,
): Promise<OwnershipTransferRow> {
  const [transfer] = await tx
    .select()
    .from(workspaceOwnershipTransferTable)
    .where(
      and(
        eq(workspaceOwnershipTransferTable.id, transferId),
        eq(workspaceOwnershipTransferTable.workspaceId, workspaceId),
      ),
    )
    .for("update");
  if (!transfer) {
    throw new ApiError(404, {
      code: "TRANSFER_NOT_FOUND",
      message: "Ownership transfer not found",
    });
  }
  return transfer;
}

export async function hydrateOwnershipTransfer(
  dbOrTx: DbOrTx,
  row: OwnershipTransferRow,
): Promise<OwnershipTransferDto> {
  const userIds = [row.fromUserId, row.toUserId].filter(
    (id): id is string => typeof id === "string" && id.length > 0,
  );
  const users =
    userIds.length > 0
      ? await dbOrTx
          .select({
            id: userTable.id,
            name: userTable.name,
            email: userTable.email,
          })
          .from(userTable)
          .where(inArray(userTable.id, userIds))
          .limit(2)
      : [];
  const byId = new Map(users.map((user) => [user.id, user]));

  return {
    id: row.id,
    workspaceId: row.workspaceId,
    fromUserId: row.fromUserId,
    toUserId: row.toUserId,
    fromUser: row.fromUserId ? (byId.get(row.fromUserId) ?? null) : null,
    toUser: row.toUserId ? (byId.get(row.toUserId) ?? null) : null,
    status: row.status as OwnershipTransferDto["status"],
    revokeOldOwnerTokens: row.revokeOldOwnerTokens,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    resolvedAt: row.resolvedAt,
  };
}

export async function deliverOwnershipTransferNotifications(input: {
  workspaceId: string;
  workspaceName: string;
  transfer: OwnershipTransferDto;
  fromUser: TransferUserRecord;
  toUser: TransferUserRecord;
  confirmUrl: string;
}): Promise<boolean> {
  const { workspaceId, workspaceName, transfer, fromUser, toUser, confirmUrl } =
    input;
  await createNotification({
    userId: toUser.id,
    title: `Ownership transfer requested for ${workspaceName}`,
    content: `${fromUser.name} requested to transfer ownership of ${workspaceName} to you.`,
    type: "workspace_ownership_transfer",
    resourceId: workspaceId,
    resourceType: "workspace",
    eventData: {
      workspaceId,
      transferId: transfer.id,
      fromUserId: fromUser.id,
      fromUserName: fromUser.name,
      confirmUrl,
    },
  }).catch((error) => {
    console.error("Failed to create ownership transfer notification:", error);
  });

  try {
    const result = await sendWorkspaceOwnershipTransferEmail(
      toUser.email,
      (brandName) => `Transfer ownership of ${workspaceName} on ${brandName}`,
      {
        workspaceName,
        initiatedByName: fromUser.name,
        initiatedByEmail: fromUser.email,
        recipientName: toUser.name,
        acceptUrl: confirmUrl,
        to: toUser.email,
        locale: toUser.locale,
        expiresAt: transfer.expiresAt,
      },
    );
    return result.success;
  } catch (error) {
    console.error("Failed to send ownership transfer email:", error);
    return false;
  }
}
