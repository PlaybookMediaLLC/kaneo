import { and, eq, inArray, sql } from "drizzle-orm";
import type { WSContext } from "hono/ws";
import db from "../database";
import {
  projectTable,
  userTable,
  workspaceUserTable,
} from "../database/schema";
import { filterUsersWithProjectAccess } from "../project-access/filter-users-with-project-access";
import { instanceAdminRoleSql } from "../utils/instance-admin-role";
import { workspaceIsActive } from "../workspace/archive/active-workspace-sql";
import { getProjectReadAccess } from "./project-read-access";

export type ProjectConnection = {
  ws: WSContext;
  userId: string;
  initiatorId: string;
  workspaceId: string;
  sessionId: string | null;
  apiKeyId?: string;
};

async function addInstanceAdmins(members: Set<string>, userIds: string[]) {
  const nonmembers = userIds.filter((userId) => !members.has(userId));
  if (nonmembers.length > 0) {
    const admins = await db
      .select({ userId: userTable.id, role: userTable.role })
      .from(userTable)
      .where(
        and(
          inArray(userTable.id, nonmembers),
          instanceAdminRoleSql(userTable.role),
        ),
      );
    for (const admin of admins) members.add(admin.userId);
  }
}

export async function readBroadcastAccess(
  projectId: string,
  recipients: ProjectConnection[],
) {
  const userIds = [...new Set(recipients.map((conn) => conn.userId))];
  let workspaceId: string | null;
  let archived: boolean;
  try {
    const [project] = await db
      .select({
        workspaceId: projectTable.workspaceId,
        archived: sql<boolean>`not ${workspaceIsActive(projectTable.workspaceId)}`,
      })
      .from(projectTable)
      .where(eq(projectTable.id, projectId))
      .limit(1);
    workspaceId = project?.workspaceId ?? null;
    archived = !!project?.archived;
  } catch (error) {
    console.error("Failed to validate project broadcast access:", error);
    return null;
  }
  let members = new Set<string>();
  let restricted = new Set<string>();
  let readers = new Set<string>();
  let apiKeys = new Map<string, string>();
  // An archived workspace has no readers: leaving `members` empty closes
  // any socket a missed revocation left open.
  if (workspaceId && !archived) {
    try {
      const [rows, permitted] = await Promise.all([
        db
          .select({
            userId: workspaceUserTable.userId,
            role: workspaceUserTable.role,
          })
          .from(workspaceUserTable)
          .where(
            and(
              eq(workspaceUserTable.workspaceId, workspaceId),
              inArray(workspaceUserTable.userId, userIds),
            ),
          ),
        filterUsersWithProjectAccess(userIds, projectId),
      ]);
      members = new Set(rows.map((row) => row.userId));
      restricted = new Set(userIds.filter((userId) => !permitted.has(userId)));
      ({ readers, apiKeys } = await getProjectReadAccess(
        workspaceId,
        recipients,
        rows,
      ));
      await addInstanceAdmins(members, userIds);
    } catch (error) {
      console.error("Failed to validate broadcast membership:", error);
      return null;
    }
  }
  return { workspaceId, archived, members, restricted, readers, apiKeys };
}

export function broadcastRevocationReason(
  conn: ProjectConnection,
  access: NonNullable<Awaited<ReturnType<typeof readBroadcastAccess>>>,
) {
  if (conn.workspaceId !== access.workspaceId)
    return "Project workspace changed";
  if (access.archived) return "Workspace archived";
  if (!access.members.has(conn.userId)) return "Workspace access revoked";
  if (access.restricted.has(conn.userId)) return "Project access revoked";
  if (
    !access.readers.has(conn.userId) ||
    (conn.apiKeyId && access.apiKeys.get(conn.apiKeyId) !== conn.userId)
  )
    return "Read permission revoked";
  return null;
}
