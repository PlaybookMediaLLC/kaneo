import { and, eq, inArray, type SQLWrapper, sql } from "drizzle-orm";
import db from "../database";
import {
  userTable,
  workspaceRoleTable,
  workspaceUserTable,
} from "../database/schema";
import { projectAccessCondition } from "../project-access/project-access-condition";
import { hasInstanceAdminRole } from "../utils/instance-admin-role";
import { type PermissionMap, rolesAllow } from "../utils/role-permissions";
import { splitRoles } from "../utils/split-roles";
import { notBannedCondition } from "../utils/user-ban";
import { workspacePermissionGrants } from "../utils/workspace-permission-grants";

// Membership, rather than public visibility or global admin privileges, defines
// who may be subscribed to private task activity. Archived workspaces hide
// their notifications until restored. Use the same predicate when
// creating, reading and delivering notifications, including historical rows.
export function notificationResourceAccess(
  userId: string,
  resourceId: string | null | SQLWrapper,
  resourceType: string | null | SQLWrapper,
  readGrants?: {
    taskWorkspaceIds: string[];
    sharedTaskWorkspaceIds?: string[];
    workspaceIds: string[];
  },
) {
  const taskRead = readGrants
    ? inArray(
        sql`notification_project.workspace_id`,
        readGrants.taskWorkspaceIds,
      )
    : sql`true`;
  const sharedTaskRead = readGrants
    ? inArray(
        sql`notification_project.workspace_id`,
        readGrants.sharedTaskWorkspaceIds ?? [],
      )
    : sql`true`;
  const workspaceRead = readGrants
    ? inArray(sql`notification_member.workspace_id`, readGrants.workspaceIds)
    : sql`true`;
  return sql<boolean>`(
    (${resourceId}::text IS NULL AND ${resourceType}::text IS NULL)
    OR (${resourceType}::text = 'task' AND EXISTS (
      SELECT 1 FROM task AS notification_task
      JOIN project AS notification_project ON notification_project.id = notification_task.project_id
      JOIN workspace_member AS notification_member ON notification_member.workspace_id = notification_project.workspace_id
      JOIN workspace AS notification_workspace ON notification_workspace.id = notification_project.workspace_id
      WHERE notification_task.id = ${resourceId} AND notification_member.user_id = ${userId}
        AND notification_workspace.archived_at IS NULL
        AND (
          (${projectAccessCondition(userId, sql`notification_project.id`)} AND ${taskRead})
          OR (
            ${sharedTaskRead}
            AND EXISTS (
              SELECT 1 FROM task_share AS notification_share
              WHERE notification_share.workspace_id = notification_project.workspace_id
                AND notification_share.project_id = notification_task.project_id
                AND notification_share.task_id = notification_task.id
                AND notification_share.user_id = ${userId}
            )
          )
        )
    ))
    OR (${resourceType}::text = 'workspace' AND EXISTS (
      SELECT 1 FROM workspace_member AS notification_member
      JOIN workspace AS notification_workspace ON notification_workspace.id = notification_member.workspace_id
      WHERE notification_member.workspace_id = ${resourceId} AND notification_member.user_id = ${userId}
        AND notification_workspace.archived_at IS NULL
        AND ${workspaceRead}
    ))
  )`;
}

// Apply current role and key grants in SQL before list limits or UPDATE RETURNING.
// One batch covers every involved workspace, regardless of notification count.
export async function notificationReadAccess(
  userId: string,
  resourceId: string | null | SQLWrapper,
  resourceType: string | null | SQLWrapper,
  apiKeyPermissions?: PermissionMap | null,
  workspaceId?: string,
) {
  const grants = await workspacePermissionGrants(userId, {
    apiKeyPermissions,
    workspaceIds: workspaceId ? [workspaceId] : undefined,
  });
  return notificationResourceAccess(userId, resourceId, resourceType, {
    taskWorkspaceIds: grants.workspaceIds.filter((id) =>
      grants.allows(id, { task: ["read"] }),
    ),
    sharedTaskWorkspaceIds: grants.workspaceIds.filter((id) =>
      grants.allows(id, { shared_item: ["read"] }),
    ),
    workspaceIds: grants.workspaceIds.filter((id) =>
      grants.allows(id, { workspace: ["read"] }),
    ),
  });
}

function evaluateNotificationRoleAccess(
  rows: Array<{
    instanceRole: string | null;
    memberRole: string | null;
    storedRole: string | null;
    permission: string | null;
    hasProjectAccess: boolean;
    hasTaskShare: boolean;
  }>,
  resourceType?: string | null,
): boolean {
  if (hasInstanceAdminRole(rows[0]?.instanceRole)) return true;
  const memberRoles = splitRoles(rows[0]?.memberRole);
  const stored = rows.flatMap((row) =>
    row.storedRole
      ? [{ role: row.storedRole, permission: row.permission }]
      : [],
  );
  if (resourceType === "task") {
    const canViaProject =
      Boolean(rows[0]?.hasProjectAccess) &&
      rolesAllow(memberRoles, stored, { task: ["read"] });
    const canViaShare =
      Boolean(rows[0]?.hasTaskShare) &&
      rolesAllow(memberRoles, stored, { shared_item: ["read"] });
    return canViaProject || canViaShare;
  }
  return rolesAllow(memberRoles, stored, { workspace: ["read"] });
}

function buildNotificationTargetExpressions(
  userId: string,
  targetId: string | null,
  targetType: string | null,
) {
  const workspaceId = sql<string>`CASE
    WHEN ${targetType}::text = 'workspace' THEN ${targetId}::text
    WHEN ${targetType}::text = 'task' THEN (
      SELECT recipient_project.workspace_id FROM task AS recipient_task
      JOIN project AS recipient_project ON recipient_project.id = recipient_task.project_id
      WHERE recipient_task.id = ${targetId}
    )
  END`;
  const hasProjectAccess = sql<boolean>`CASE
    WHEN ${targetType}::text = 'task' THEN EXISTS (
      SELECT 1 FROM task AS access_task
      JOIN project AS access_project ON access_project.id = access_task.project_id
      WHERE access_task.id = ${targetId}
        AND ${projectAccessCondition(userId, sql`access_project.id`)}
    )
    ELSE false
  END`;
  const hasTaskShare = sql<boolean>`CASE
    WHEN ${targetType}::text = 'task' THEN EXISTS (
      SELECT 1 FROM task AS share_task
      JOIN project AS share_project ON share_project.id = share_task.project_id
      JOIN task_share AS active_share ON active_share.workspace_id = share_project.workspace_id
        AND active_share.project_id = share_task.project_id
        AND active_share.task_id = share_task.id
        AND active_share.user_id = ${userId}
      WHERE share_task.id = ${targetId}
    )
    ELSE false
  END`;
  return { workspaceId, hasProjectAccess, hasTaskShare };
}

export async function canReceiveResourceNotification(
  userId: string,
  resourceId?: string | null,
  resourceType?: string | null,
  database: Pick<typeof db, "select"> = db,
) {
  const targetId = resourceId ?? null;
  const targetType = resourceType ?? null;
  const { workspaceId, hasProjectAccess, hasTaskShare } =
    buildNotificationTargetExpressions(userId, targetId, targetType);
  const rows = await database
    .select({
      id: userTable.id,
      instanceRole: userTable.role,
      memberRole: workspaceUserTable.role,
      storedRole: workspaceRoleTable.role,
      permission: workspaceRoleTable.permission,
      hasProjectAccess,
      hasTaskShare,
    })
    .from(userTable)
    .leftJoin(
      workspaceUserTable,
      and(
        eq(workspaceUserTable.userId, userTable.id),
        eq(workspaceUserTable.workspaceId, workspaceId),
      ),
    )
    .leftJoin(
      workspaceRoleTable,
      eq(workspaceRoleTable.workspaceId, workspaceUserTable.workspaceId),
    )
    .where(
      and(
        eq(userTable.id, userId),
        notBannedCondition(),
        notificationResourceAccess(userId, targetId, targetType),
      ),
    );
  if (!rows.length) return false;
  if (!targetId && !targetType) return true;
  return evaluateNotificationRoleAccess(rows, targetType);
}
