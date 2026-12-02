import { eq } from "drizzle-orm";
import db from "../database";
import { userTable, workspaceUserTable } from "../database/schema";
import { instanceAdminRoleSql } from "../utils/instance-admin-role";
import { isLimitedCollaboratorMemberRole } from "../utils/task-share-access";

export async function listWorkspaceRecipientIds(
  workspaceId: string,
): Promise<string[]> {
  const [members, admins] = await Promise.all([
    db
      .select({
        userId: workspaceUserTable.userId,
        role: workspaceUserTable.role,
      })
      .from(workspaceUserTable)
      .where(eq(workspaceUserTable.workspaceId, workspaceId)),
    db
      .select({ userId: userTable.id })
      .from(userTable)
      .where(instanceAdminRoleSql(userTable.role)),
  ]);
  const fullMembers = members.filter(
    (member) => !isLimitedCollaboratorMemberRole(member.role),
  );
  return [...new Set([...fullMembers, ...admins].map((row) => row.userId))];
}
