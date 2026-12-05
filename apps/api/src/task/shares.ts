import { and, desc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db, { schema } from "../database";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { notBannedCondition } from "../utils/user-ban";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import { revokeItemShare } from "../ws";

const taskShareSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  taskId: z.string(),
  userId: z.string(),
  userName: z.string().nullable(),
  userEmail: z.string().nullable(),
  sharedByUserId: z.string().nullable(),
  createdAt: z.string(),
});

const taskShareParams = z.object({ taskId: z.string().min(1) });
const deleteTaskShareParams = z.object({
  taskId: z.string().min(1),
  userId: z.string().min(1),
});
const createTaskShareBody = z.object({ userId: z.string().min(1) });

async function listSharesForTask(workspaceId: string, taskId: string) {
  const rows = await db
    .select({
      id: schema.taskShareTable.id,
      workspaceId: schema.taskShareTable.workspaceId,
      projectId: schema.taskShareTable.projectId,
      taskId: schema.taskShareTable.taskId,
      userId: schema.taskShareTable.userId,
      userName: schema.userTable.name,
      userEmail: schema.userTable.email,
      sharedByUserId: schema.taskShareTable.sharedByUserId,
      createdAt: schema.taskShareTable.createdAt,
    })
    .from(schema.taskShareTable)
    .innerJoin(
      schema.userTable,
      eq(schema.taskShareTable.userId, schema.userTable.id),
    )
    .where(
      and(
        eq(schema.taskShareTable.workspaceId, workspaceId),
        eq(schema.taskShareTable.taskId, taskId),
      ),
    )
    .orderBy(desc(schema.taskShareTable.createdAt))
    .limit(200);
  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));
}

async function loadTaskAndMemberForShare(
  workspaceId: string,
  taskId: string,
  targetUserId: string,
) {
  const [[task], [member]] = await Promise.all([
    db
      .select({
        id: schema.taskTable.id,
        projectId: schema.taskTable.projectId,
        workspaceId: schema.projectTable.workspaceId,
      })
      .from(schema.taskTable)
      .innerJoin(
        schema.projectTable,
        eq(schema.taskTable.projectId, schema.projectTable.id),
      )
      .where(
        and(
          eq(schema.taskTable.id, taskId),
          eq(schema.projectTable.workspaceId, workspaceId),
        ),
      )
      .limit(1),
    db
      .select({
        userId: schema.workspaceUserTable.userId,
        userName: schema.userTable.name,
        userEmail: schema.userTable.email,
      })
      .from(schema.workspaceUserTable)
      .innerJoin(
        schema.userTable,
        eq(schema.workspaceUserTable.userId, schema.userTable.id),
      )
      .where(
        and(
          eq(schema.workspaceUserTable.workspaceId, workspaceId),
          eq(schema.workspaceUserTable.userId, targetUserId),
          notBannedCondition(),
        ),
      )
      .limit(1),
  ]);
  if (!task) {
    throw new HTTPException(404, { message: "Task not found" });
  }
  if (!member) {
    throw new HTTPException(404, {
      message: "User is not an active member of this workspace",
    });
  }
  return { task, member };
}

async function createShareForTask(params: {
  workspaceId: string;
  taskId: string;
  targetUserId: string;
  actorUserId: string;
}) {
  const { task, member } = await loadTaskAndMemberForShare(
    params.workspaceId,
    params.taskId,
    params.targetUserId,
  );
  await db
    .insert(schema.taskShareTable)
    .values({
      workspaceId: params.workspaceId,
      projectId: task.projectId,
      taskId: task.id,
      userId: member.userId,
      sharedByUserId: params.actorUserId,
    })
    .onConflictDoNothing();

  const [share] = await db
    .select()
    .from(schema.taskShareTable)
    .where(
      and(
        eq(schema.taskShareTable.workspaceId, params.workspaceId),
        eq(schema.taskShareTable.taskId, task.id),
        eq(schema.taskShareTable.userId, member.userId),
      ),
    )
    .limit(1);
  if (!share) {
    throw new HTTPException(500, { message: "Failed to persist task share" });
  }
  return {
    id: share.id,
    workspaceId: share.workspaceId,
    projectId: share.projectId,
    taskId: share.taskId,
    userId: share.userId,
    userName: member.userName,
    userEmail: member.userEmail,
    sharedByUserId: share.sharedByUserId,
    createdAt: share.createdAt.toISOString(),
  };
}

const listTaskSharesRoute = createRoute({
  method: "get",
  operationId: "listTaskShares",
  path: "/{taskId}/shares",
  tags: ["Tasks"],
  summary: "List task shares",
  description:
    "List workspace members who have been granted item-level access to this task.",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: { params: taskShareParams },
  responses: {
    200: jsonResponse("Task share grants", z.array(taskShareSchema)),
    403: errorResponse("Missing task:update permission or project access"),
    404: errorResponse("Task not found"),
  },
});

const createTaskShareRoute = createRoute({
  method: "post",
  operationId: "createTaskShare",
  path: "/{taskId}/shares",
  tags: ["Tasks"],
  summary: "Share a task with a workspace member",
  description:
    "Grant an active workspace member (including limited collaborators) access to view and comment on this task.",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: {
    params: taskShareParams,
    body: {
      required: true,
      content: { "application/json": { schema: createTaskShareBody } },
    },
  },
  responses: {
    200: jsonResponse("Created or existing task share", taskShareSchema),
    403: errorResponse("Missing task:update permission or project access"),
    404: errorResponse("Task or workspace member not found"),
  },
});

const deleteTaskShareRoute = createRoute({
  method: "delete",
  operationId: "deleteTaskShare",
  path: "/{taskId}/shares/{userId}",
  tags: ["Tasks"],
  summary: "Revoke a task share",
  description:
    "Revoke a workspace member's item-level access to this task and broadcast immediate revocation.",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: { params: deleteTaskShareParams },
  responses: {
    200: jsonResponse("Revocation result", z.object({ deleted: z.boolean() })),
    403: errorResponse("Missing task:update permission or project access"),
    404: errorResponse("Task not found"),
  },
});

export const taskShareRoutes = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(listTaskSharesRoute, async (c) =>
    c.json(
      await listSharesForTask(
        c.get("workspaceId"),
        c.req.valid("param").taskId,
      ),
      200,
    ),
  )
  .openapi(createTaskShareRoute, async (c) =>
    c.json(
      await createShareForTask({
        workspaceId: c.get("workspaceId"),
        taskId: c.req.valid("param").taskId,
        targetUserId: c.req.valid("json").userId,
        actorUserId: c.get("userId"),
      }),
      200,
    ),
  )
  .openapi(deleteTaskShareRoute, async (c) => {
    const { taskId, userId } = c.req.valid("param");
    const workspaceId = c.get("workspaceId");
    const deleted = await db
      .delete(schema.taskShareTable)
      .where(
        and(
          eq(schema.taskShareTable.workspaceId, workspaceId),
          eq(schema.taskShareTable.taskId, taskId),
          eq(schema.taskShareTable.userId, userId),
        ),
      )
      .returning({ id: schema.taskShareTable.id });
    if (deleted.length > 0) {
      await revokeItemShare(userId, workspaceId, "task", taskId);
    }
    return c.json({ deleted: deleted.length > 0 }, 200);
  });
