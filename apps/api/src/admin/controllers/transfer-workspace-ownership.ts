import { isLimitedCollaboratorRole } from "@kaneo/permissions";
import { and, eq, inArray } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { syncWorkspaceSeats } from "../../billing/controllers/sync-seats";
import db from "../../database";
import { userTable, workspaceUserTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { clearMemberProjectAccess } from "../../project-access/clear-member-project-access";
import type { DbOrTx } from "../../project-access/db-or-tx";
import { isOwnerRole } from "../../project-access/is-owner-role";
import { clearMemberItemShares } from "../../workspace-members/clear-member-item-shares";
import { cancelPendingOwnershipTransfersForUser } from "../../workspace/ownership-transfer-helpers";
import { revokeWorkspaceRoleChange } from "../../ws";
import type { AdminAuditRequest } from "../audit/admin-audit-request";
import { recordWorkspaceMemberAction } from "../audit/record-workspace-member-action";
import { lockWorkspace } from "../lock-workspace";
import listWorkspaceMembers from "./list-workspace-members";

type TransferParty = { id: string; name: string; email: string };

async function loadTransferParties(
  tx: DbOrTx,
  userId: string,
  otherOwners: string[],
): Promise<{
  previousOwner: TransferParty | null;
  newOwner: TransferParty | null;
}> {
  const userIds = [...new Set([userId, ...otherOwners])];
  const users = await tx
    .select({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
    })
    .from(userTable)
    .where(inArray(userTable.id, userIds))
    .limit(userIds.length);
  const byId = new Map(users.map((user) => [user.id, user]));
  const primaryPreviousId = otherOwners[0];
  return {
    previousOwner: primaryPreviousId
      ? (byId.get(primaryPreviousId) ?? null)
      : null,
    newOwner: byId.get(userId) ?? null,
  };
}

async function updateOwnershipRolesInTx(
  tx: DbOrTx,
  workspaceId: string,
  userId: string,
  otherOwners: string[],
): Promise<void> {
  if (otherOwners.length > 0) {
    await tx
      .update(workspaceUserTable)
      .set({ role: "admin" })
      .where(
        and(
          eq(workspaceUserTable.workspaceId, workspaceId),
          inArray(workspaceUserTable.userId, otherOwners),
        ),
      );
  }
  await tx
    .update(workspaceUserTable)
    .set({ role: "owner" })
    .where(
      and(
        eq(workspaceUserTable.workspaceId, workspaceId),
        eq(workspaceUserTable.userId, userId),
      ),
    );
  await clearMemberProjectAccess(workspaceId, userId, tx);
  await Promise.all(
    [...new Set([userId, ...otherOwners])].map((affectedUserId) =>
      cancelPendingOwnershipTransfersForUser(tx, workspaceId, affectedUserId),
    ),
  );
}

async function applyAdminTransferInTx(
  tx: DbOrTx,
  workspaceId: string,
  userId: string,
  audit: AdminAuditRequest,
): Promise<{ demotedOwnerIds: string[]; wasLimited: boolean }> {
  const members = await lockWorkspace(tx, workspaceId);
  const target = members.find((candidate) => candidate.userId === userId);
  if (!target) {
    throw new HTTPException(404, { message: "Member not found" });
  }
  const otherOwners = members
    .filter((candidate) => isOwnerRole(candidate.role))
    .map((owner) => owner.userId)
    .filter((ownerId) => ownerId !== userId);
  if (isOwnerRole(target.role) && otherOwners.length === 0) {
    throw new HTTPException(400, {
      message: "This member is already the workspace owner",
    });
  }

  const { previousOwner, newOwner } = await loadTransferParties(
    tx,
    userId,
    otherOwners,
  );
  await updateOwnershipRolesInTx(tx, workspaceId, userId, otherOwners);
  await recordWorkspaceMemberAction(tx, audit, {
    action: "workspace.owner_transferred",
    workspaceId,
    userId,
    metadata: {
      previousOwner,
      newOwner,
      previousRole: target.role,
      previousOwnerIds: otherOwners,
      workspaceId,
    },
  });
  return {
    demotedOwnerIds: otherOwners,
    wasLimited: isLimitedCollaboratorRole(target.role),
  };
}

async function transferWorkspaceOwnership(
  request: { workspaceId: string; userId: string },
  audit: AdminAuditRequest,
) {
  const { workspaceId, userId } = request;
  const { demotedOwnerIds, wasLimited } = await db.transaction((tx) =>
    applyAdminTransferInTx(tx, workspaceId, userId, audit),
  );

  if (wasLimited) {
    await clearMemberItemShares(workspaceId, userId);
  }
  const affectedUsers = [...new Set([userId, ...demotedOwnerIds])];
  await Promise.all(
    affectedUsers.map((affectedUserId) =>
      revokeWorkspaceRoleChange(affectedUserId, workspaceId),
    ),
  );
  await syncWorkspaceSeats(workspaceId).catch((error) => {
    console.error(
      "Failed to sync workspace seats after admin ownership transfer:",
      error,
    );
  });
  await publishEvent("project_access.updated", { workspaceId, userId });
  return listWorkspaceMembers(workspaceId);
}

export default transferWorkspaceOwnership;
