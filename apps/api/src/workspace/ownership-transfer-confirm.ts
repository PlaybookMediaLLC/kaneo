import { isLimitedCollaboratorRole } from "@kaneo/permissions";
import { and, eq, inArray } from "drizzle-orm";
import type { AdminAuditRequest } from "../admin/audit/admin-audit-request";
import { recordWorkspaceMemberAction } from "../admin/audit/record-workspace-member-action";
import { lockWorkspace } from "../admin/lock-workspace";
import { syncWorkspaceSeats } from "../billing/controllers/sync-seats";
import db from "../database";
import {
  apikeyTable,
  workspaceOwnershipTransferTable,
  workspaceUserTable,
} from "../database/schema";
import { ApiError } from "../errors/api-error";
import { publishEvent } from "../events";
import { clearMemberProjectAccess } from "../project-access/clear-member-project-access";
import type { DbOrTx } from "../project-access/db-or-tx";
import { revokeApiKeyConnections, revokeWorkspaceRoleChange } from "../ws";
import {
  hydrateOwnershipTransfer,
  isOwnerRole,
  loadTransferUsersByIds,
  lockTransferRow,
  type LockedMember,
  type OwnershipTransferDto,
  type OwnershipTransferRow,
  validateTargetAccount,
} from "./ownership-transfer-helpers";
import {
  disableRevokedWorkspaceApps,
  discoverWorkspaceAppKeyIds,
} from "./ownership-transfer-quills-apps";

type AcceptedTransferResult = {
  outcome: "accepted";
  transfer: OwnershipTransferDto;
  fromUserId: string;
  previousOwnerIds: string[];
  revokedKeyIds: string[];
  deletedAppKeyIds: string[];
};

type ConfirmTxResult =
  | { outcome: "expired" }
  | { outcome: "invalid_from_owner" }
  | AcceptedTransferResult;

async function revokeOldOwnerKeysInTx(
  tx: DbOrTx,
  fromUserId: string,
  revokeAll: boolean,
  workspaceAppKeyIds: string[],
): Promise<{ revokedKeyIds: string[]; deletedAppKeyIds: string[] }> {
  const appKeySet = new Set(workspaceAppKeyIds);
  if (revokeAll) {
    const deleted = await tx
      .delete(apikeyTable)
      .where(eq(apikeyTable.referenceId, fromUserId))
      .returning({ id: apikeyTable.id });
    const revokedKeyIds = deleted.map((row) => row.id);
    return {
      revokedKeyIds,
      deletedAppKeyIds: revokedKeyIds.filter((id) => appKeySet.has(id)),
    };
  }
  if (workspaceAppKeyIds.length === 0) {
    return { revokedKeyIds: [], deletedAppKeyIds: [] };
  }
  const deleted = await tx
    .delete(apikeyTable)
    .where(
      and(
        eq(apikeyTable.referenceId, fromUserId),
        inArray(apikeyTable.id, workspaceAppKeyIds),
      ),
    )
    .returning({ id: apikeyTable.id });
  const revokedKeyIds = deleted.map((row) => row.id);
  return { revokedKeyIds, deletedAppKeyIds: revokedKeyIds };
}

async function swapOwnershipRolesInTx(
  tx: DbOrTx,
  workspaceId: string,
  callerUserId: string,
  members: LockedMember[],
): Promise<string[]> {
  const promoted = await tx
    .update(workspaceUserTable)
    .set({ role: "owner" })
    .where(
      and(
        eq(workspaceUserTable.workspaceId, workspaceId),
        eq(workspaceUserTable.userId, callerUserId),
      ),
    )
    .returning({ id: workspaceUserTable.id });
  if (promoted.length !== 1) {
    throw new ApiError(409, {
      code: "PROMOTION_FAILED",
      message: "Could not promote the nominated member to owner",
    });
  }

  const previousOwnerIds = members
    .filter((m) => isOwnerRole(m.role) && m.userId !== callerUserId)
    .map((m) => m.userId);
  if (previousOwnerIds.length > 0) {
    await tx
      .update(workspaceUserTable)
      .set({ role: "admin" })
      .where(
        and(
          eq(workspaceUserTable.workspaceId, workspaceId),
          inArray(workspaceUserTable.userId, previousOwnerIds),
        ),
      );
  }
  await clearMemberProjectAccess(workspaceId, callerUserId, tx);
  return previousOwnerIds;
}

async function loadValidatedConfirmParties(
  tx: DbOrTx,
  members: LockedMember[],
  fromUserId: string,
  callerUserId: string,
) {
  const toMember = members.find((m) => m.userId === callerUserId);
  if (!toMember) {
    throw new ApiError(403, {
      code: "NOT_A_MEMBER",
      message: "You are no longer a member of this workspace",
    });
  }
  if (isLimitedCollaboratorRole(toMember.role)) {
    throw new ApiError(403, {
      code: "INVALID_TRANSFER_TARGET",
      message: "Limited collaborators cannot accept workspace ownership",
    });
  }
  const users = await loadTransferUsersByIds(tx, [fromUserId, callerUserId]);
  const toUser = users.get(callerUserId);
  const fromUser = users.get(fromUserId);
  validateTargetAccount(toUser);
  if (!fromUser) {
    throw new ApiError(409, {
      code: "TRANSFER_INVALIDATED",
      message: "Previous owner account no longer exists",
    });
  }
  return { toMember, fromUser, toUser: toUser! };
}

type ConfirmPromotionParams = {
  workspaceId: string;
  callerUserId: string;
  fromUserId: string;
  members: LockedMember[];
  transfer: OwnershipTransferRow;
  workspaceAppKeyIds: string[];
  audit: AdminAuditRequest;
  now: Date;
};

async function applyTransferPromotionInTx(
  tx: DbOrTx,
  params: ConfirmPromotionParams,
): Promise<AcceptedTransferResult> {
  const { workspaceId, callerUserId, fromUserId, members, transfer, now } =
    params;
  const { toMember, fromUser, toUser } = await loadValidatedConfirmParties(
    tx,
    members,
    fromUserId,
    callerUserId,
  );
  const previousOwnerIds = await swapOwnershipRolesInTx(
    tx,
    workspaceId,
    callerUserId,
    members,
  );
  const [accepted] = await tx
    .update(workspaceOwnershipTransferTable)
    .set({ status: "accepted", resolvedAt: now })
    .where(eq(workspaceOwnershipTransferTable.id, transfer.id))
    .returning();
  const { revokedKeyIds, deletedAppKeyIds } = await revokeOldOwnerKeysInTx(
    tx,
    fromUserId,
    transfer.revokeOldOwnerTokens,
    params.workspaceAppKeyIds,
  );
  await recordWorkspaceMemberAction(tx, params.audit, {
    action: "workspace.owner_transferred",
    workspaceId,
    userId: callerUserId,
    metadata: {
      previousOwner: {
        id: fromUser.id,
        name: fromUser.name,
        email: fromUser.email,
      },
      newOwner: { id: toUser.id, name: toUser.name, email: toUser.email },
      previousRole: toMember.role,
      previousOwnerIds,
      transferId: transfer.id,
      revokedKeyCount: revokedKeyIds.length,
      workspaceId,
    },
  });
  return {
    outcome: "accepted",
    transfer: await hydrateOwnershipTransfer(tx, accepted!),
    fromUserId,
    previousOwnerIds,
    revokedKeyIds,
    deletedAppKeyIds,
  };
}

async function executeConfirmInTx(
  tx: DbOrTx,
  params: {
    workspaceId: string;
    transferId: string;
    callerUserId: string;
    workspaceAppKeyIds: string[];
    audit: AdminAuditRequest;
    now: Date;
  },
): Promise<ConfirmTxResult> {
  const { workspaceId, transferId, callerUserId, now } = params;
  const members = await lockWorkspace(tx, workspaceId);
  const transfer = await lockTransferRow(tx, workspaceId, transferId);
  if (transfer.toUserId !== callerUserId) {
    throw new ApiError(403, {
      code: "TRANSFER_FORBIDDEN",
      message: "Only the nominated recipient can confirm this transfer",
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
    return { outcome: "expired" };
  }
  const fromMember = members.find((m) => m.userId === transfer.fromUserId);
  if (!transfer.fromUserId || !fromMember || !isOwnerRole(fromMember.role)) {
    await tx
      .update(workspaceOwnershipTransferTable)
      .set({ status: "canceled", resolvedAt: now })
      .where(eq(workspaceOwnershipTransferTable.id, transfer.id));
    return { outcome: "invalid_from_owner" };
  }

  return applyTransferPromotionInTx(tx, {
    ...params,
    fromUserId: transfer.fromUserId,
    members,
    transfer,
  });
}

async function runPostCommitEffects(
  workspaceId: string,
  callerUserId: string,
  result: AcceptedTransferResult,
): Promise<void> {
  await revokeApiKeyConnections(result.fromUserId, result.revokedKeyIds).catch(
    (error) => {
      console.error(
        "Failed to revoke API key connections after ownership transfer:",
        error,
      );
    },
  );
  const roleChangeUsers = [
    ...new Set([result.fromUserId, callerUserId, ...result.previousOwnerIds]),
  ];
  await Promise.all(
    roleChangeUsers.map((userId) =>
      revokeWorkspaceRoleChange(userId, workspaceId).catch((error) => {
        console.error(
          "Failed to revoke role WebSocket after ownership transfer:",
          error,
        );
      }),
    ),
  );
  await syncWorkspaceSeats(workspaceId).catch((error) => {
    console.error(
      "Failed to sync workspace seats after ownership transfer:",
      error,
    );
  });
  await publishEvent("project_access.updated", {
    workspaceId,
    userId: callerUserId,
  }).catch((error) => {
    console.error(
      "Failed to publish project_access.updated after ownership transfer:",
      error,
    );
  });
  await disableRevokedWorkspaceApps(
    workspaceId,
    callerUserId,
    result.deletedAppKeyIds,
  ).catch((error) => {
    console.error(
      "Failed to disable revoked workspace apps after ownership transfer:",
      error,
    );
  });
}

export async function confirmWorkspaceOwnershipTransfer(input: {
  workspaceId: string;
  transferId: string;
  callerUserId: string;
  audit: AdminAuditRequest;
}): Promise<{ transfer: OwnershipTransferDto; revokedKeyCount: number }> {
  const { workspaceId, transferId, callerUserId, audit } = input;
  const now = new Date();
  const [precheck] = await db
    .select({
      status: workspaceOwnershipTransferTable.status,
      toUserId: workspaceOwnershipTransferTable.toUserId,
    })
    .from(workspaceOwnershipTransferTable)
    .where(
      and(
        eq(workspaceOwnershipTransferTable.id, transferId),
        eq(workspaceOwnershipTransferTable.workspaceId, workspaceId),
      ),
    )
    .limit(1);

  const workspaceAppKeyIds =
    precheck?.status === "pending" && precheck.toUserId === callerUserId
      ? await discoverWorkspaceAppKeyIds(workspaceId, callerUserId)
      : [];

  const result = await db.transaction((tx) =>
    executeConfirmInTx(tx, {
      workspaceId,
      transferId,
      callerUserId,
      workspaceAppKeyIds,
      audit,
      now,
    }),
  );

  if (result.outcome === "expired") {
    throw new ApiError(410, {
      code: "TRANSFER_EXPIRED",
      message: "This ownership transfer has expired",
    });
  }
  if (result.outcome === "invalid_from_owner") {
    throw new ApiError(409, {
      code: "TRANSFER_INVALIDATED",
      message: "The initiating owner is no longer an active workspace owner",
    });
  }

  await runPostCommitEffects(workspaceId, callerUserId, result);
  return {
    transfer: result.transfer,
    revokedKeyCount: result.revokedKeyIds.length,
  };
}
