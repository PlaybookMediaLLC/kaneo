import { z } from "../openapi";

export const taskIdParam = z.object({
  taskId: z.string().openapi({
    description: "ID of the task.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
});

export const commentParam = z.object({
  id: z.string().openapi({
    description: "ID of the comment, which is the ID of its activity row.",
    example: "si3jh727m8v762jwwzngo8cn",
  }),
});

const commentContent = z.string().min(1).max(10_000).openapi({
  description:
    'Comment body as produced by the editor, 1 to 10,000 characters. An @mention is a `<kaneo-mention id="…">` tag holding the mentioned user\'s ID.',
  example: "Deployed to staging, ready for review.",
});

export const createCommentBody = z.object({
  content: commentContent,
  // Both or neither: a name without a source would render as an unattributed
  // impersonation of a real account.
  externalUserName: z.string().max(120).optional().openapi({
    description:
      "Display name of the original author of an imported comment, up to 120 characters. Used only together with externalSource and ignored on its own. Sending both requires the `workspace:manage_settings` permission.",
    example: "Grace Hopper",
  }),
  externalSource: z
    .enum(["planka", "trello", "jira", "plane", "linear", "kaneo"])
    .optional()
    .openapi({
      description:
        "Tool the comment was imported from. Used only together with externalUserName. Sending both requires the `workspace:manage_settings` permission.",
      example: "trello",
    }),
});

export const updateCommentBody = z.object({
  content: commentContent,
});
