import { asc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { postTasks } from "../../database/quills/schema/platform-links";
import { defineQuillsRoute } from "../framework/define-route";
import {
  assignable,
  linkedTasks,
  taskTarget,
} from "../framework/platform-reads";
import { createKaneoTask, deleteKaneoTask } from "../framework/platform-writes";
import {
  linkCreatedTask,
  taskDraft,
  taskFailureMessages,
} from "../integrations/post-task";
import { findPost, loadProjects } from "./visibility";

// Requests become Kaneo tasks (RFC 0005, phase 1): create a task from a request as the caller, and list a
// request's tasks. Linking an existing task stays in quills/links.ts.

const params = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description: "Post ID, as a TypeID or a UUID",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});

const createTask = defineQuillsRoute({
  method: "post",
  path: "/posts/{postId}/tasks",
  operationId: "createQuillsPostTask",
  summary: "Create a task from a post and link it",
  description:
    "Creates a task as the caller through the task controller, then links it to the post. Requires the `quills:update` permission, the workspace `task:create` permission and access to the project; a project the caller cannot create tasks in is 403. The task gets the post title, a description with the post text, a link back and the demand counts (no customer names), the post's target date, the post owner as assignee when the project allows it, and the board's delivery priority (default medium). If the post is deleted before the link is stored, the new task is deleted again. Records a `post.task_linked` event with source `manual`.",
  action: "update",
  native: { task: ["create"] },
  params,
  body: z.object({
    projectId: z.string().min(1).max(200).openapi({
      description: "ID of the project to create the task in",
      example: "k3x9p2m7q4v8w1z5n6b0c2d4",
    }),
    columnId: z.string().min(1).max(200).nullable().optional().openapi({
      description:
        "ID of the project column for the task. Omitted or null: the project's first column that is not final.",
      example: "c7d2f9h4j6k8m1n3p5q7r9s2",
    }),
    title: z.string().trim().min(1).max(500).optional().openapi({
      description:
        "Task title, 1 to 500 characters after trimming. Omitted: the post title.",
      example: "Add CSV export to reports",
    }),
  }),
  response: z.object({
    taskId: z.string().openapi({
      description: "ID of the created task",
      example: "m8n2b5v7c9x1z3l4k6j8h0g2",
    }),
    projectId: z.string().openapi({
      description: "ID of the task's project",
      example: "k3x9p2m7q4v8w1z5n6b0c2d4",
    }),
  }),
  responseDescription: "The created and linked task",
  errors: {
    400: "The task fields were refused",
    404: "Post not found, deleted, or on a board the caller cannot see, or project not found",
    409: "The project is archived, the column does not exist, or the plan does not include it",
  },
  project: ({ body }) => body.projectId,
  load: loadProjects,
  event: ({ params }, result) => ({
    type: "post.task_linked",
    entityType: "post",
    entityId: params.postId,
    payload: { taskId: result.taskId, source: "manual" },
  }),
  prepare: async ({ db, params, loaded: projects, actor }) => {
    const draft = await taskDraft(db, params.postId, projects);
    if (!draft) throw new HTTPException(404, { message: "Post not found" });
    return { draft, userId: actor.userId };
  },
  call: async ({ draft, userId }, { body, workspaceId }) => {
    const target = await taskTarget(
      workspaceId,
      userId,
      body.projectId,
      body.columnId ?? null,
    );
    if ("reason" in target)
      throw new HTTPException(target.reason === "forbidden" ? 403 : 409, {
        message: taskFailureMessages[target.reason],
      });
    const owner = draft.ownerUserId;
    const task = await createKaneoTask({
      userId,
      projectId: body.projectId,
      status: target.status,
      title: body.title ?? draft.title,
      description: draft.description,
      priority: draft.delivery?.priority ?? "medium",
      assigneeId:
        owner && (await assignable(workspaceId, body.projectId, owner))
          ? owner
          : undefined,
      dueDate: draft.dueDate,
    });
    return { ...task, userId };
  },
  // The post was deleted between the read and the link: the new task must not stay unlinked.
  revert: (task) => deleteKaneoTask(task.id, task.userId),
  handler: async ({ db, actor, params, called }) => {
    if (!(await linkCreatedTask(db, actor, params.postId, called.id, "manual")))
      throw new HTTPException(404, { message: "Post not found" });
    return { taskId: called.id, projectId: called.projectId };
  },
});

const task = z.object({
  taskId: z.string().openapi({
    description: "ID of the task",
    example: "m8n2b5v7c9x1z3l4k6j8h0g2",
  }),
  key: z.string().nullable().openapi({
    description: "The task's ticket ID, such as APP-12; null when it has none",
    example: "APP-12",
  }),
  title: z.string().openapi({
    description: "Task title",
    example: "Add CSV export to reports",
  }),
  projectId: z.string().openapi({
    description: "ID of the task's project",
    example: "k3x9p2m7q4v8w1z5n6b0c2d4",
  }),
  columnName: z.string().nullable().openapi({
    description: "Name of the task's column; null when unknown",
    example: "In progress",
  }),
  columnColor: z.string().nullable().openapi({
    description: "Color of the task's column; null when it has none",
    example: "#f59e0b",
  }),
  done: z.boolean().openapi({ description: "The task is in a final column." }),
  assigneeName: z.string().nullable().openapi({
    description: "Name of the task's assignee; null when unassigned",
    example: "Sam Rivera",
  }),
  source: z.enum(["manual", "rule", "import"]).openapi({
    description:
      "How the link was made. `manual`: a teammate created or linked the task. `rule`: the board's task rule created it. `import`: an import linked it.",
  }),
});

const listTasks = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/tasks",
  operationId: "listQuillsPostTasks",
  summary: "List the tasks linked to a post",
  description:
    "Lists the linked tasks in projects that the caller can open, oldest link first, at most 100. `hidden` counts the linked tasks in projects that the caller cannot open; their fields are left out. Requires the `quills:read` permission and the workspace `project:read` permission.",
  action: "read",
  native: { project: ["read"] },
  params,
  response: z.object({
    items: z.array(task).openapi({
      description: "Linked tasks the caller can open, oldest link first",
    }),
    hidden: z.number().openapi({
      description:
        "Number of linked tasks in projects the caller cannot open, among the first 100 links",
      example: 1,
    }),
  }),
  responseDescription: "Linked tasks",
  errors: {
    404: "Post not found, deleted, or on a board the caller cannot see",
  },
  load: loadProjects,
  prepare: async ({ db, params, loaded: projects, actor }) => {
    await findPost(db, params.postId, projects);
    const links = await db
      .select({ taskId: postTasks.taskId, source: postTasks.source })
      .from(postTasks)
      .where(eq(postTasks.postId, params.postId))
      .orderBy(asc(postTasks.createdAt), asc(postTasks.taskId))
      .limit(100);
    return { links, userId: actor.userId };
  },
  // Kaneo reads, with no Quills transaction open: only tasks in projects the caller can open.
  call: async ({ links, userId }, { workspaceId }) => {
    const source = new Map(links.map((link) => [link.taskId, link.source]));
    const tasks = await linkedTasks(workspaceId, userId, [...source.keys()]);
    return {
      items: tasks.items.map((item) => ({
        ...item,
        source: source.get(item.taskId)!,
      })),
      hidden: tasks.hidden,
    };
  },
  handler: async ({ called }) => called,
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...createTask)
  .openapi(...listTasks);
