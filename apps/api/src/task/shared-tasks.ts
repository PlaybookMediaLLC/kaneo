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
import { requireTaskReadOrShared } from "../utils/task-share-access";
import { workspaceAccess } from "../utils/workspace-access-middleware";

const sharedTaskItemSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  workspaceId: z.string(),
  projectId: z.string(),
  projectName: z.string(),
  projectSlug: z.string(),
  columnName: z.string().nullable(),
  title: z.string(),
  status: z.string(),
  priority: z.string(),
  number: z.number().nullable(),
  dueDate: z.string().nullable(),
  assigneeName: z.string().nullable(),
  sharedByUserId: z.string().nullable(),
  sharedAt: z.string(),
  updatedAt: z.string(),
});

const sharedTaskDetailSchema = sharedTaskItemSchema.extend({
  description: z.string().nullable(),
});

const listSharedTasksParams = z.object({ workspaceId: z.string().min(1) });
const getSharedTaskParams = z.object({
  workspaceId: z.string().min(1),
  taskId: z.string().min(1),
});

function formatSharedTaskRow(row: {
  shareId: string;
  taskId: string;
  workspaceId: string;
  projectId: string;
  projectName: string;
  projectSlug: string;
  columnName: string | null;
  title: string;
  status: string;
  priority: string;
  number: number | null;
  dueDate: Date | null;
  assigneeName: string | null;
  sharedByUserId: string | null;
  sharedAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.shareId,
    taskId: row.taskId,
    workspaceId: row.workspaceId,
    projectId: row.projectId,
    projectName: row.projectName,
    projectSlug: row.projectSlug,
    columnName: row.columnName,
    title: row.title,
    status: row.status,
    priority: row.priority,
    number: row.number,
    dueDate: row.dueDate ? row.dueDate.toISOString() : null,
    assigneeName: row.assigneeName,
    sharedByUserId: row.sharedByUserId,
    sharedAt: row.sharedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const listSharedTasksRoute = createRoute({
  method: "get",
  operationId: "listSharedTasks",
  path: "/tasks/{workspaceId}",
  tags: ["Tasks"],
  summary: "List tasks shared with me",
  description:
    "List tasks explicitly shared with the caller in this workspace, including embedded project and column names so limited collaborators never need project list access.",
  middleware: [
    workspaceAccess.fromParamAllowLimited("workspaceId"),
    requireTaskReadOrShared(),
  ] as const,
  request: { params: listSharedTasksParams },
  responses: {
    200: jsonResponse("Shared tasks", z.array(sharedTaskItemSchema)),
    403: errorResponse("Missing read permission"),
    404: errorResponse("Workspace not found"),
  },
});

const getSharedTaskRoute = createRoute({
  method: "get",
  operationId: "getSharedTask",
  path: "/tasks/{workspaceId}/{taskId}",
  tags: ["Tasks"],
  summary: "Get a task shared with me",
  description:
    "Get a single task explicitly shared with the caller in this workspace, with embedded project and column names.",
  middleware: [
    workspaceAccess.fromParamAllowLimited("workspaceId"),
    requireTaskReadOrShared(),
  ] as const,
  request: { params: getSharedTaskParams },
  responses: {
    200: jsonResponse("Shared task detail", sharedTaskDetailSchema),
    403: errorResponse("Missing read permission"),
    404: errorResponse("Shared task not found"),
  },
});

export const sharedTaskRoutes = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(listSharedTasksRoute, async (c) => {
    const workspaceId = c.req.valid("param").workspaceId;
    const userId = c.get("userId");
    const rows = await db
      .select({
        shareId: schema.taskShareTable.id,
        taskId: schema.taskTable.id,
        workspaceId: schema.taskShareTable.workspaceId,
        projectId: schema.projectTable.id,
        projectName: schema.projectTable.name,
        projectSlug: schema.projectTable.slug,
        columnName: schema.columnTable.name,
        title: schema.taskTable.title,
        status: schema.taskTable.status,
        priority: schema.taskTable.priority,
        number: schema.taskTable.number,
        dueDate: schema.taskTable.dueDate,
        assigneeName: schema.userTable.name,
        sharedByUserId: schema.taskShareTable.sharedByUserId,
        sharedAt: schema.taskShareTable.createdAt,
        updatedAt: schema.taskTable.updatedAt,
      })
      .from(schema.taskShareTable)
      .innerJoin(
        schema.taskTable,
        and(
          eq(schema.taskShareTable.taskId, schema.taskTable.id),
          eq(schema.taskShareTable.projectId, schema.taskTable.projectId),
        ),
      )
      .innerJoin(
        schema.projectTable,
        eq(schema.taskTable.projectId, schema.projectTable.id),
      )
      .leftJoin(
        schema.columnTable,
        eq(schema.taskTable.columnId, schema.columnTable.id),
      )
      .leftJoin(
        schema.userTable,
        eq(schema.taskTable.userId, schema.userTable.id),
      )
      .where(
        and(
          eq(schema.taskShareTable.workspaceId, workspaceId),
          eq(schema.taskShareTable.userId, userId),
        ),
      )
      .orderBy(desc(schema.taskShareTable.createdAt))
      .limit(200);
    return c.json(rows.map(formatSharedTaskRow), 200);
  })
  .openapi(getSharedTaskRoute, async (c) => {
    const { workspaceId, taskId } = c.req.valid("param");
    const userId = c.get("userId");
    const [row] = await db
      .select({
        shareId: schema.taskShareTable.id,
        taskId: schema.taskTable.id,
        workspaceId: schema.taskShareTable.workspaceId,
        projectId: schema.projectTable.id,
        projectName: schema.projectTable.name,
        projectSlug: schema.projectTable.slug,
        columnName: schema.columnTable.name,
        title: schema.taskTable.title,
        description: schema.taskTable.description,
        status: schema.taskTable.status,
        priority: schema.taskTable.priority,
        number: schema.taskTable.number,
        dueDate: schema.taskTable.dueDate,
        assigneeName: schema.userTable.name,
        sharedByUserId: schema.taskShareTable.sharedByUserId,
        sharedAt: schema.taskShareTable.createdAt,
        updatedAt: schema.taskTable.updatedAt,
      })
      .from(schema.taskShareTable)
      .innerJoin(
        schema.taskTable,
        and(
          eq(schema.taskShareTable.taskId, schema.taskTable.id),
          eq(schema.taskShareTable.projectId, schema.taskTable.projectId),
        ),
      )
      .innerJoin(
        schema.projectTable,
        eq(schema.taskTable.projectId, schema.projectTable.id),
      )
      .leftJoin(
        schema.columnTable,
        eq(schema.taskTable.columnId, schema.columnTable.id),
      )
      .leftJoin(
        schema.userTable,
        eq(schema.taskTable.userId, schema.userTable.id),
      )
      .where(
        and(
          eq(schema.taskShareTable.workspaceId, workspaceId),
          eq(schema.taskShareTable.userId, userId),
          eq(schema.taskShareTable.taskId, taskId),
        ),
      )
      .limit(1);
    if (!row) {
      throw new HTTPException(404, { message: "Shared task not found" });
    }
    return c.json(
      { ...formatSharedTaskRow(row), description: row.description },
      200,
    );
  });
