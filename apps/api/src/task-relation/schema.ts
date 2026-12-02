import { z } from "../openapi";

export const taskIdParam = z.object({
  taskId: z.string().openapi({
    description: "ID of the task whose relations to list.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
});

export const taskRelationParam = z.object({
  id: z.string().openapi({
    description: "ID of the task relation.",
    example: "pmb0jkv56js39ktxgnarw8sc",
  }),
});

export const projectIdParam = z.object({
  projectId: z.string().openapi({
    description: "ID of the project.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
});

export const createTaskRelationBody = z.object({
  sourceTaskId: z.string().openapi({
    description:
      "ID of the source task: the parent for `subtask`, the blocking task for `blocks`. Its workspace is the one the request is authorized against.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
  targetTaskId: z.string().openapi({
    description:
      "ID of the target task: the subtask for `subtask`, the blocked task for `blocks`. Must be in the source task's workspace and must not be the source task.",
    example: "p15q5mwm4dm31qgfyrygj35y",
  }),
  relationType: z.enum(["subtask", "blocks", "related"]).openapi({
    description:
      "Type of link: `subtask` makes the target a subtask of the source, `blocks` means the source blocks the target, and `related` links the two without a direction.",
    example: "blocks",
  }),
});
