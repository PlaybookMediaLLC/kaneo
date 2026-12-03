import { and, eq } from "drizzle-orm";
import { syncWorkspaceSeats } from "../billing/controllers/sync-seats";
import db from "../database";
import { withQuillsSystemWorkspace } from "../database/quills/client";
import { principal } from "../database/quills/schema/auth";
import { emailMailboxes } from "../database/quills/schema/email-mailboxes";
import { publishEvent } from "../events";
import { clearMemberProjectAccess } from "../project-access/clear-member-project-access";
import { hasInstanceAdminRole } from "../utils/instance-admin-role";
import { cancelPendingOwnershipTransfersForUser } from "../workspace/ownership-transfer-helpers";
import { revokeWorkspaceConnections } from "../ws";
import { clearMemberItemShares } from "./clear-member-item-shares";

async function disconnectRemovedMemberMailboxes(
  workspaceId: string,
  userId: string,
) {
  await withQuillsSystemWorkspace(
    workspaceId,
    async (tx) => {
      const [memberPrincipal] = await tx
        .select({ id: principal.id })
        .from(principal)
        .where(eq(principal.kaneoUserId, userId))
        .limit(1);
      if (!memberPrincipal) return;
      await tx
        .update(emailMailboxes)
        .set({
          status: "disconnected",
          encryptedCredentials: null,
          nextPollAt: null,
          syncStallAt: null,
          noInboundAlertAt: null,
          disconnectedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(emailMailboxes.accountKind, "private"),
            eq(emailMailboxes.ownerPrincipalId, memberPrincipal.id),
          ),
        );
    },
    { allowArchived: true },
  );
}

export async function handleMemberRemoved(removal: {
  workspaceId: string;
  userId: string;
  userRole: string | null | undefined;
}) {
  const { workspaceId, userId, userRole } = removal;
  await clearMemberProjectAccess(workspaceId, userId).catch((error) => {
    console.error("Project access cleanup failed:", error);
  });
  await clearMemberItemShares(workspaceId, userId).catch((error) => {
    console.error("Item share cleanup failed:", error);
  });
  await cancelPendingOwnershipTransfersForUser(db, workspaceId, userId).catch(
    (error) => {
      console.error("Pending ownership transfer cleanup failed:", error);
    },
  );
  await disconnectRemovedMemberMailboxes(workspaceId, userId).catch((error) => {
    console.error("Private mailbox offboarding failed:", error);
  });
  await publishEvent("project_members.updated", { workspaceId });
  if (!hasInstanceAdminRole(userRole)) {
    await revokeWorkspaceConnections(userId, workspaceId, {
      role: userRole ?? null,
    });
  }
  void syncWorkspaceSeats(workspaceId).catch((error) => {
    console.error("Seat sync after member remove failed:", error);
  });
}
