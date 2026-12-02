import { isLimitedCollaboratorRole } from "@kaneo/permissions";
import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { workspaceUserTable } from "../../database/schema";
import { isOwnerRole } from "../../project-access/is-owner-role";
import { clearMemberItemShares } from "../../workspace-members/clear-member-item-shares";
import { cancelPendingOwnershipTransfersForUser } from "../../workspace/ownership-transfer-helpers";
import type { AdminAuditRequest } from "../audit/admin-audit-request";
import { recordWorkspaceMemberAction } from "../audit/record-workspace-member-action";
import { isAssignableWorkspaceRole } from "../is-assignable-workspace-role";
import { lockWorkspace } from "../lock-workspace";
import { revokeWorkspaceRoleChange } from "../../ws";
import { syncWorkspaceSeats } from "../../billing/controllers/sync-seats";
import listWorkspaceMembers from "./list-workspace-members";

async function applyMemberRoleUpdateInTx(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  request: { workspaceId: string; userId: string; role: string },
  audit: AdminAuditRequest,
) {
  const { workspaceId, userId, role } = request;
  const members = await lockWorkspace(tx, workspaceId);
  const member = members.find((candidate) => candidate.userId === userId);
  if (!member) {
    throw new HTTPException(404, { message: "Member not found" });
  }
  if (!(await isAssignableWorkspaceRole(tx, workspaceId, role))) {
    throw new HTTPException(400, {
      message:
        "Unknown role. Use the ownership transfer to make someone the owner",
    });
  }
  const owners = members.filter((candidate) => isOwnerRole(candidate.role));
  if (isOwnerRole(member.role) && owners.length === 1) {
    throw new HTTPException(409, {
      message:
        "Transfer ownership to another member before changing the only owner's role",
    });
  }
  await tx
    .update(workspaceUserTable)
    .set({ role })
    .where(
      and(
        eq(workspaceUserTable.workspaceId, workspaceId),
        eq(workspaceUserTable.userId, userId),
      ),
    );
  if (member.role === role) return { roleChanged: false, clearShares: false };
  await cancelPendingOwnershipTransfersForUser(tx, workspaceId, userId);
  await recordWorkspaceMemberAction(tx, audit, {
    action: "workspace.member_role_changed",
    workspaceId,
    userId,
    metadata: { previousRole: member.role, role },
  });
  return {
    roleChanged: true,
    clearShares:
      isLimitedCollaboratorRole(member.role) &&
      !isLimitedCollaboratorRole(role),
  };
}

async function updateWorkspaceMemberRole(
  request: { workspaceId: string; userId: string; role: string },
  audit: AdminAuditRequest,
) {
  const { workspaceId, userId } = request;
  const result = await db.transaction((tx) =>
    applyMemberRoleUpdateInTx(tx, request, audit),
  );
  if (result.clearShares) {
    await clearMemberItemShares(workspaceId, userId);
  }
  if (result.roleChanged) {
    await revokeWorkspaceRoleChange(userId, workspaceId);
    await syncWorkspaceSeats(workspaceId).catch((error) => {
      console.error("Failed to sync workspace seats after role update:", error);
    });
  }
  return listWorkspaceMembers(workspaceId);
}

export default updateWorkspaceMemberRole;
