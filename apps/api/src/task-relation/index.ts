import { eq } from "drizzle-orm";
import type { Context, Next } from "hono";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import { projectTable, taskRelationTable, taskTable } from "../database/schema";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { assertProjectAccess } from "../project-access/assert-project-access";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import {
  isLimitedCollaboratorMemberRole,
  requireTaskReadOrShared,
} from "../utils/task-share-access";
import { validateWorkspaceAccess } from "../utils/validate-workspace-access";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import createTaskRelation from "./controllers/create-task-relation";
import deleteTaskRelation from "./controllers/delete-task-relation";
import getProjectTaskRelations from "./controllers/get-project-task-relations";
import getTaskRelations from "./controllers/get-task-relations";
import {
  taskRelationListSchema,
  taskRelationSchema,
  taskRelationWithTasksListSchema,
} from "./response";
import {
  createTaskRelationBody,
  projectIdParam,
  taskIdParam,
  taskRelationParam,
} from "./schema";

async function scopeOfTask(taskId: string) {
  const [task] = await db
    .select({
      workspaceId: projectTable.workspaceId,
      projectId: projectTable.id,
    })
    .from(taskTable)
    .innerJoin(projectTable, eq(taskTable.projectId, projectTable.id))
    .where(eq(taskTable.id, taskId))
    .limit(1);
  return task ?? null;
}

function requireUserId(c: Context) {
  const userId = c.get("userId");
  if (!userId) {
    throw new HTTPException(401, { message: "Unauthorized" });
  }
  return userId as string;
}

// Route middleware runs before the request validators, so these read the raw
// request rather than c.req.valid(), which is not populated yet.
async function scopeToSourceTask(c: Context, next: Next) {
  const userId = requireUserId(c);

  const body = (await c.req.json().catch(() => ({}))) as {
    sourceTaskId?: unknown;
  };
  const sourceTaskId =
    typeof body?.sourceTaskId === "string" ? body.sourceTaskId : null;
  if (!sourceTaskId) {
    throw new HTTPException(400, { message: "sourceTaskId is required" });
  }

  const scope = await scopeOfTask(sourceTaskId);
  if (!scope) {
    throw new HTTPException(404, { message: "Source task not found" });
  }

  await validateWorkspaceAccess(userId, scope.workspaceId, undefined, {
    notFoundMessage: "Source task not found",
  });
  await assertProjectAccess(userId, scope.projectId);
  c.set("workspaceId", scope.workspaceId);
  return next();
}

async function scopeToRelation(c: Context, next: Next) {
  const userId = requireUserId(c);

  const id = c.req.param("id");
  const [rel] = await db
    .select({ sourceTaskId: taskRelationTable.sourceTaskId })
    .from(taskRelationTable)
    .where(eq(taskRelationTable.id, id ?? ""))
    .limit(1);
  if (!rel) {
    throw new HTTPException(404, { message: "Task relation not found" });
  }

  const scope = await scopeOfTask(rel.sourceTaskId);
  if (!scope) {
    throw new HTTPException(404, { message: "Task not found" });
  }

  await validateWorkspaceAccess(userId, scope.workspaceId, undefined, {
    notFoundMessage: "Task relation not found",
  });
  await assertProjectAccess(userId, scope.projectId);
  c.set("workspaceId", scope.workspaceId);
  return next();
}

const getTaskRelationsRoute = createRoute({
  method: "get",
  operationId: "getTaskRelations",
  path: "/{taskId}",
  tags: ["Task Relations"],
  summary: "List task relations",
  description:
    "Lists every relation where the task is the source or the target, each with a summary of both linked tasks. Relations whose other task is outside the workspace or in a project the caller cannot access are left out. Requires access to the task's project and the `task:read` workspace permission.",
  middleware: [
    workspaceAccess.fromSharedTaskId("taskId"),
    requireTaskReadOrShared(),
  ] as const,
  request: { params: taskIdParam },
  responses: {
    200: jsonResponse(
      "Task relations with the linked task summaries",
      taskRelationWithTasksListSchema,
    ),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse("Task not found"),
  },
});

const getProjectTaskRelationsRoute = createRoute({
  method: "get",
  operationId: "getProjectTaskRelations",
  path: "/project/{projectId}",
  tags: ["Task Relations"],
  summary: "List a project's task relations",
  description:
    "Lists every relation whose source and target tasks are both in the project, without the task summaries the per-task route returns. Intended for views that render many tasks at once and already hold them. Relations reaching outside the project are left out. Requires access to the project and the `task:read` workspace permission.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ task: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "Relations between tasks in the project",
      taskRelationListSchema,
    ),
    403: errorResponse(
      "No access to the project, or missing task:read permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const createTaskRelationRoute = createRoute({
  method: "post",
  operationId: "createTaskRelation",
  path: "/",
  tags: ["Task Relations"],
  summary: "Create task relation",
  description:
    "Links two tasks in the same workspace. For `subtask` the source is the parent and the target the subtask; for `blocks` the source blocks the target; `related` has no direction. A task cannot be linked to itself, and a link of the same type between the same two tasks, in either direction, cannot be created twice. Publishes `task-relation.created`. Requires access to both tasks' projects and the `task:update` permission in the source task's workspace.",
  middleware: [
    scopeToSourceTask,
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: createTaskRelationBody } },
    },
  },
  responses: {
    200: jsonResponse("The created relation", taskRelationSchema),
    400: errorResponse(
      "Invalid body, missing `sourceTaskId`, or a task linked to itself",
    ),
    403: errorResponse(
      "No access to either task's project, or missing task:update permission",
    ),
    404: errorResponse(
      "Source task not found, or target task not found in the source task's workspace",
    ),
    409: errorResponse("This relation already exists"),
  },
});

const deleteTaskRelationRoute = createRoute({
  method: "delete",
  operationId: "deleteTaskRelation",
  path: "/{id}",
  tags: ["Task Relations"],
  summary: "Delete task relation",
  description:
    "Removes a link between two tasks and returns it. Both tasks must be in the source task's workspace and in projects the caller can access; the tasks themselves are kept. Publishes `task-relation.deleted`. Requires the `task:update` permission in the source task's workspace.",
  middleware: [
    scopeToRelation,
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: { params: taskRelationParam },
  responses: {
    200: jsonResponse("The deleted relation", taskRelationSchema),
    403: errorResponse(
      "No access to the source task's project, or missing task:update permission",
    ),
    404: errorResponse(
      "Task relation not found, or one of its tasks is outside the workspace or in a project the caller cannot access",
    ),
  },
});

const taskRelation = apiRouter<
  BaseVariables & { workspaceId: string; workspaceMemberRole?: string | null }
>()
  // Registered before "/{taskId}" so the literal segment is matched first.
  .openapi(getProjectTaskRelationsRoute, async (c) =>
    c.json(await getProjectTaskRelations(c.req.valid("param").projectId), 200),
  )
  .openapi(getTaskRelationsRoute, async (c) =>
    c.json(
      await getTaskRelations(
        c.req.valid("param").taskId,
        c.get("workspaceId"),
        c.get("userId"),
        {
          limitedOnly: isLimitedCollaboratorMemberRole(
            c.get("workspaceMemberRole"),
          ),
        },
      ),
      200,
    ),
  )
  .openapi(createTaskRelationRoute, async (c) => {
    const { sourceTaskId, targetTaskId, relationType } = c.req.valid("json");
    return c.json(
      await createTaskRelation({
        sourceTaskId,
        targetTaskId,
        relationType,
        userId: c.get("userId"),
        workspaceId: c.get("workspaceId"),
      }),
      200,
    );
  })
  .openapi(deleteTaskRelationRoute, async (c) =>
    c.json(
      await deleteTaskRelation(
        c.req.valid("param").id,
        c.get("userId"),
        c.get("workspaceId"),
      ),
      200,
    ),
  );

export default taskRelation;
