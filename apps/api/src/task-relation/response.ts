import { responseTimestamp, z } from "../openapi";

const relationTypeDescription =
  "How the two tasks relate: `subtask` (the target is a subtask of the source), `blocks` (the source blocks the target), or `related` (no direction).";

const relatedTaskSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the task.",
      example: "p15q5mwm4dm31qgfyrygj35y",
    }),
    title: z.string().openapi({
      description: "Title of the task.",
      example: "Update the pricing page",
    }),
    status: z.string().openapi({
      description:
        "The slug of the column the task sits in, or `planned` or `archived`.",
      example: "to-do",
    }),
    isCompleted: z.boolean().openapi({
      description:
        "Whether the task is in a final column of its own project. An archived subtask target retains its completion state from before archiving.",
      example: false,
    }),
    priority: z.string().nullable().openapi({
      description:
        "Priority of the task: `no-priority`, `low`, `medium`, `high` or `urgent`. Null when none is stored.",
      example: "medium",
    }),
    number: z.number().nullable().openapi({
      description: "Per-project counter shown as {projectSlug}-{number}.",
      example: 14,
    }),
    projectId: z.string().openapi({
      description: "ID of the project the task belongs to.",
      example: "cef5d6uaajgxwpe38vkp4khl",
    }),
    userId: z.string().nullable().openapi({
      description: "ID of the assignee. Null when the task is unassigned.",
      example: "dvbh5d4ue1zvi3duyefsoqma",
    }),
    assigneeName: z.string().nullable().openapi({
      description:
        "Display name of the assignee. Null when the task is unassigned.",
      example: "Ben Okafor",
    }),
  })
  .openapi("RelatedTask", {
    description: "A summary of one of the two tasks in a relation.",
  });

export const taskRelationSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the task relation.",
      example: "pmb0jkv56js39ktxgnarw8sc",
    }),
    sourceTaskId: z.string().openapi({
      description:
        "ID of the source task: the parent for `subtask`, the blocking task for `blocks`.",
      example: "bkh59p9dpz3efjy7e59v55jd",
    }),
    targetTaskId: z.string().openapi({
      description:
        "ID of the target task: the subtask for `subtask`, the blocked task for `blocks`.",
      example: "p15q5mwm4dm31qgfyrygj35y",
    }),
    relationType: z.string().openapi({
      description: relationTypeDescription,
      example: "blocks",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the relation was created, in UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
  })
  .openapi("TaskRelation", { description: "A link between two tasks." });

// Always present in practice: relations whose endpoints are not both visible in
// the workspace are dropped. Nullable only because the lookup is a map read.
export const taskRelationWithTasksSchema = taskRelationSchema
  .extend({
    sourceTask: relatedTaskSchema.nullable(),
    targetTask: relatedTaskSchema.nullable(),
  })
  .openapi("TaskRelationWithTasks", {
    description:
      "A relation with a summary of both tasks in `sourceTask` and `targetTask`. Both are always present in responses.",
  });

export const taskRelationWithTasksListSchema = z.array(
  taskRelationWithTasksSchema,
);

export const taskRelationListSchema = z.array(taskRelationSchema);
