import { isLimitedCollaboratorRole } from "@kaneo/permissions";
import { and, eq, gt, gte } from "drizzle-orm";
import { lockWorkspace } from "../admin/lock-workspace";
import db from "../database";
import {
  workspaceOwnershipTransferTable,
  workspaceTable,
  workspaceUserTable,
} from "../database/schema";
import { ApiError } from "../errors/api-error";
import type { DbOrTx } from "../project-access/db-or-tx";
import {
  buildOwnershipTransferConfirmUrl,
  deliverOwnershipTransferNotifications,
  expireStaleOwnershipTransfers,
  hydrateOwnershipTransfer,
  isOwnerRole,
  listSanitizedActiveApiKeys,
  loadTransferUsersByIds,
  lockTransferRow,
  type LockedMember,
  type OwnershipTransferDto,
  type SanitizedApiKeyDto,
  validateTargetAccount,
} from "./ownership-transfer-helpers";

const TRANSFER_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const INITIATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_INITIATES_PER_WINDOW = 5;

function isUniqueViolation(error: unknown): boolean {
  const code =
    (error as { code?: string; cause?: { code?: string } } | null)?.code ??
    (error as { cause?: { code?: string } } | null)?.cause?.code;
  return code === "23505";
}

function validateInitiateMembers(
  members: LockedMember[],
  callerUserId: string,
  toUserId: string,
): void {
  const caller = members.find((m) => m.userId === callerUserId);
  if (!caller || !isOwnerRole(caller.role)) {
    throw new ApiError(403, {
      code: "OWNER_REQUIRED",
      message: "Only a workspace owner can transfer ownership",
    });
  }
  if (toUserId === callerUserId) {
    throw new ApiError(400, {
      code: "INVALID_TRANSFER_TARGET",
      message: "Cannot transfer ownership to yourself",
    });
  }
  const target = members.find((m) => m.userId === toUserId);
  if (!target) {
    throw new ApiError(404, {
      code: "MEMBER_NOT_FOUND",
      message: "Target user is not a member of this workspace",
    });
  }
  if (isLimitedCollaboratorRole(target.role)) {
    throw new ApiError(400, {
      code: "INVALID_TRANSFER_TARGET",
      message:
        "Cannot transfer ownership to a limited collaborator; promote them to a full workspace role first",
    });
  }
  const otherOwners = members.filter(
    (m) => isOwnerRole(m.role) && m.userId !== toUserId,
  );
  if (isOwnerRole(target.role) && otherOwners.length === 0) {
    throw new ApiError(400, {
      code: "ALREADY_OWNER",
      message: "This member is already the workspace owner",
    });
  }
}

async function checkInitiateGuards(
  tx: DbOrTx,
  workspaceId: string,
  now: Date,
): Promise<void> {
  const [existing] = await tx
    .select({ id: workspaceOwnershipTransferTable.id })
    .from(workspaceOwnershipTransferTable)
    .where(
      and(
        eq(workspaceOwnershipTransferTable.workspaceId, workspaceId),
        eq(workspaceOwnershipTransferTable.status, "pending"),
      ),
    )
    .limit(1);
  if (existing) {
    throw new ApiError(409, {
      code: "TRANSFER_ALREADY_PENDING",
      message: "An ownership transfer is already pending for this workspace",
    });
  }

  const windowStart = new Date(now.getTime() - INITIATE_WINDOW_MS);
  const recent = await tx
    .select({ id: workspaceOwnershipTransferTable.id })
    .from(workspaceOwnershipTransferTable)
    .where(
      and(
        eq(workspaceOwnershipTransferTable.workspaceId, workspaceId),
        gte(workspaceOwnershipTransferTable.createdAt, windowStart),
      ),
    )
    .limit(MAX_INITIATES_PER_WINDOW);
  if (recent.length >= MAX_INITIATES_PER_WINDOW) {
    throw new ApiError(429, {
      code: "TRANSFER_RATE_LIMITED",
      message:
        "Too many ownership transfer requests. Please wait before trying again.",
    });
  }
}

async function insertPendingTransferInTx(
  tx: DbOrTx,
  input: {
    workspaceId: string;
    callerUserId: string;
    toUserId: string;
    revokeOldOwnerTokens: boolean;
    now: Date;
  },
) {
  const { workspaceId, callerUserId, toUserId, revokeOldOwnerTokens, now } =
    input;
  const members = await lockWorkspace(tx, workspaceId);
  await expireStaleOwnershipTransfers(tx, workspaceId, now);
  validateInitiateMembers(members, callerUserId, toUserId);

  const users = await loadTransferUsersByIds(tx, [callerUserId, toUserId]);
  const toUser = users.get(toUserId);
  const fromUser = users.get(callerUserId);
  validateTargetAccount(toUser);
  if (!fromUser) {
    throw new ApiError(404, {
      code: "USER_NOT_FOUND",
      message: "Initiating user not found",
    });
  }

  const [workspace] = await tx
    .select({ name: workspaceTable.name })
    .from(workspaceTable)
    .where(eq(workspaceTable.id, workspaceId))
    .limit(1);
  if (!workspace) {
    throw new ApiError(404, {
      code: "WORKSPACE_NOT_FOUND",
      message: "Workspace not found",
    });
  }

  await checkInitiateGuards(tx, workspaceId, now);
  const [inserted] = await tx
    .insert(workspaceOwnershipTransferTable)
    .values({
      workspaceId,
      fromUserId: callerUserId,
      toUserId,
      status: "pending",
      revokeOldOwnerTokens,
      expiresAt: new Date(now.getTime() + TRANSFER_TTL_MS),
      resolvedAt: null,
    })
    .returning();

  return {
    transfer: await hydrateOwnershipTransfer(tx, inserted!),
    workspaceName: workspace.name,
    fromUser,
    toUser: toUser!,
  };
}

export async function initiateWorkspaceOwnershipTransfer(input: {
  workspaceId: string;
  callerUserId: string;
  toUserId: string;
  revokeOldOwnerTokens: boolean;
}): Promise<{
  transfer: OwnershipTransferDto;
  emailSent: boolean;
  confirmUrl: string;
}> {
  const now = new Date();
  let committed: Awaited<ReturnType<typeof insertPendingTransferInTx>>;
  try {
    committed = await db.transaction((tx) =>
      insertPendingTransferInTx(tx, { ...input, now }),
    );
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, {
        code: "TRANSFER_ALREADY_PENDING",
        message: "An ownership transfer is already pending for this workspace",
      });
    }
    throw error;
  }

  const confirmUrl = buildOwnershipTransferConfirmUrl(input.workspaceId);
  const emailSent = await deliverOwnershipTransferNotifications({
    workspaceId: input.workspaceId,
    workspaceName: committed.workspaceName,
    transfer: committed.transfer,
    fromUser: committed.fromUser,
    toUser: committed.toUser,
    confirmUrl,
  });
  return { transfer: committed.transfer, emailSent, confirmUrl };
}

async function requireWorkspaceMemberRole(
  workspaceId: string,
  callerUserId: string,
): Promise<string> {
  const [callerMember] = await db
    .select({ role: workspaceUserTable.role })
    .from(workspaceUserTable)
    .where(
      and(
        eq(workspaceUserTable.workspaceId, workspaceId),
        eq(workspaceUserTable.userId, callerUserId),
      ),
    )
    .limit(1);
  if (!callerMember) {
    throw new ApiError(403, {
      code: "NOT_A_MEMBER",
      message: "You must be a member of this workspace",
    });
  }
  return callerMember.role;
}

export async function getWorkspaceOwnershipTransfer(input: {
  workspaceId: string;
  callerUserId: string;
}): Promise<{
  transfer: OwnershipTransferDto | null;
  activeApiKeys?: SanitizedApiKeyDto[];
  confirmUrl?: string;
}> {
  const { workspaceId, callerUserId } = input;
  const callerRole = await requireWorkspaceMemberRole(
    workspaceId,
    callerUserId,
  );
  const now = new Date();
  const [pending] = await db
    .select()
    .from(workspaceOwnershipTransferTable)
    .where(
      and(
        eq(workspaceOwnershipTransferTable.workspaceId, workspaceId),
        eq(workspaceOwnershipTransferTable.status, "pending"),
        gt(workspaceOwnershipTransferTable.expiresAt, now),
      ),
    )
    .limit(1);

  if (!pending) {
    return isOwnerRole(callerRole)
      ? {
          transfer: null,
          activeApiKeys: await listSanitizedActiveApiKeys(
            db,
            callerUserId,
            now,
          ),
        }
      : { transfer: null };
  }

  const isFrom = pending.fromUserId === callerUserId;
  const isTo = pending.toUserId === callerUserId;
  if (!isFrom && !isTo) return { transfer: null };

  const transfer = await hydrateOwnershipTransfer(db, pending);
  const confirmUrl = buildOwnershipTransferConfirmUrl(workspaceId);
  if (isFrom && pending.fromUserId) {
    return {
      transfer,
      activeApiKeys: await listSanitizedActiveApiKeys(
        db,
        pending.fromUserId,
        now,
      ),
      confirmUrl,
    };
  }
  return { transfer, confirmUrl };
}

export async function declineWorkspaceOwnershipTransfer(input: {
  workspaceId: string;
  transferId: string;
  callerUserId: string;
}): Promise<{ transfer: OwnershipTransferDto }> {
  const { workspaceId, transferId, callerUserId } = input;
  const now = new Date();
  const result = await db.transaction(async (tx) => {
    await lockWorkspace(tx, workspaceId);
    const transfer = await lockTransferRow(tx, workspaceId, transferId);
    if (transfer.toUserId !== callerUserId) {
      throw new ApiError(403, {
        code: "TRANSFER_FORBIDDEN",
        message: "Only the nominated recipient can decline this transfer",
      });
    }
    if (transfer.status !== "pending") {
      throw new ApiError(409, {
        code: "TRANSFER_NOT_PENDING",
        message: "This ownership transfer is no longer pending",
      });
    }
    if (transfer.expiresAt <= now) {
      await tx
        .update(workspaceOwnershipTransferTable)
        .set({ status: "expired", resolvedAt: now })
        .where(eq(workspaceOwnershipTransferTable.id, transfer.id));
      return { expired: true as const };
    }
    const [declined] = await tx
      .update(workspaceOwnershipTransferTable)
      .set({ status: "declined", resolvedAt: now })
      .where(eq(workspaceOwnershipTransferTable.id, transfer.id))
      .returning();
    return {
      expired: false as const,
      transfer: await hydrateOwnershipTransfer(tx, declined!),
    };
  });
  if (result.expired) {
    throw new ApiError(410, {
      code: "TRANSFER_EXPIRED",
      message: "This ownership transfer has expired",
    });
  }
  return { transfer: result.transfer };
}

export async function cancelWorkspaceOwnershipTransfer(input: {
  workspaceId: string;
  transferId: string;
  callerUserId: string;
}): Promise<{ transfer: OwnershipTransferDto }> {
  const { workspaceId, transferId, callerUserId } = input;
  const now = new Date();
  const transfer = await db.transaction(async (tx) => {
    await lockWorkspace(tx, workspaceId);
    const existing = await lockTransferRow(tx, workspaceId, transferId);
    if (existing.fromUserId !== callerUserId) {
      throw new ApiError(403, {
        code: "TRANSFER_FORBIDDEN",
        message: "Only the initiating owner can cancel this transfer",
      });
    }
    if (existing.status !== "pending") {
      throw new ApiError(409, {
        code: "TRANSFER_NOT_PENDING",
        message: "This ownership transfer is no longer pending",
      });
    }
    const [canceled] = await tx
      .update(workspaceOwnershipTransferTable)
      .set({ status: "canceled", resolvedAt: now })
      .where(eq(workspaceOwnershipTransferTable.id, existing.id))
      .returning();
    return hydrateOwnershipTransfer(tx, canceled!);
  });
  return { transfer };
}
