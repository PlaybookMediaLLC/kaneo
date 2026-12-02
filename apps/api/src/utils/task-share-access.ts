import { isLimitedCollaboratorRole } from "@kaneo/permissions";
import { and, eq } from "drizzle-orm";
import type { Context, Next } from "hono";
import { HTTPException } from "hono/http-exception";
import db, { schema } from "../database";
import type { DbOrTx } from "../project-access/db-or-tx";
import {
  requireAnyWorkspacePermission,
  requireWorkspacePermission,
} from "./require-workspace-permission";
import { splitRoles } from "./split-roles";

export function isLimitedCollaboratorMemberRole(
  role: string | null | undefined,
): boolean {
  return splitRoles(role).some((name) => isLimitedCollaboratorRole(name));
}

export async function hasActiveTaskShare(
  userId: string,
  workspaceId: string,
  taskId: string,
  database: DbOrTx = db,
): Promise<boolean> {
  const [share] = await database
    .select({ id: schema.taskShareTable.id })
    .from(schema.taskShareTable)
    .innerJoin(
      schema.taskTable,
      and(
        eq(schema.taskShareTable.taskId, schema.taskTable.id),
        eq(schema.taskShareTable.projectId, schema.taskTable.projectId),
      ),
    )
    .where(
      and(
        eq(schema.taskShareTable.workspaceId, workspaceId),
        eq(schema.taskShareTable.taskId, taskId),
        eq(schema.taskShareTable.userId, userId),
      ),
    )
    .limit(1);
  return Boolean(share);
}

export async function assertSharedTaskAccess(params: {
  userId: string;
  workspaceId: string;
  taskId: string | null;
  notFoundMessage: string;
  allowSharedTask?: boolean;
  allowLimitedCollaborator?: boolean;
}): Promise<void> {
  if (params.allowLimitedCollaborator) {
    return;
  }
  if (!params.allowSharedTask || !params.taskId) {
    throw new HTTPException(403, {
      message: "Limited collaborators can only access explicitly shared items",
    });
  }
  const shared = await hasActiveTaskShare(
    params.userId,
    params.workspaceId,
    params.taskId,
  );
  if (!shared) {
    throw new HTTPException(404, { message: params.notFoundMessage });
  }
}

export function requireTaskReadOrShared() {
  const normal = requireWorkspacePermission({ task: ["read"] });
  const shared = requireWorkspacePermission({ shared_item: ["read"] });
  return async (c: Context, next: Next) => {
    const role = c.get("workspaceMemberRole") as string | null | undefined;
    if (isLimitedCollaboratorMemberRole(role)) {
      return shared(c, next);
    }
    return normal(c, next);
  };
}

export function requireTaskCommentOrShared() {
  const normal = requireAnyWorkspacePermission([
    { task: ["update"] },
    { task: ["comment"] },
  ]);
  const shared = requireWorkspacePermission({ shared_item: ["comment"] });
  return async (c: Context, next: Next) => {
    const role = c.get("workspaceMemberRole") as string | null | undefined;
    if (isLimitedCollaboratorMemberRole(role)) {
      return shared(c, next);
    }
    return normal(c, next);
  };
}

export function requireTaskImageUploadPermission() {
  const updatePerm = requireWorkspacePermission({ task: ["update"] });
  const commentPerm = requireTaskCommentOrShared();
  return async (c: Context, next: Next) => {
    const body = (await c.req.json().catch(() => ({}))) as {
      surface?: unknown;
    };
    if (body?.surface === "comment") {
      return commentPerm(c, next);
    }
    return updatePerm(c, next);
  };
}
