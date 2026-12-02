import { pagingNumber, z } from "../openapi";

export const activitiesQuery = z.object({
  limit: pagingNumber(1, 100).optional().openapi({
    description:
      "Maximum number of recent activities to return, from 1 to 100. Omit it for the full feed.",
    example: 20,
  }),
});

export const taskIdParam = z.object({
  taskId: z.string().openapi({
    description: "ID of the task.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
});

export const workspaceIdParam = z.object({
  workspaceId: z.string().min(1).openapi({
    description: "ID of the workspace.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
});

const activityTaskId = z.string().openapi({
  description: "ID of the task the activity belongs to.",
  example: "bkh59p9dpz3efjy7e59v55jd",
});

const commentActivityId = z.string().openapi({
  description: "ID of the comment, which is the ID of its activity row.",
  example: "si3jh727m8v762jwwzngo8cn",
});

const commentText = z.string().max(10_000).openapi({
  description:
    'Comment body as produced by the editor, up to 10,000 characters. An @mention is a `<kaneo-mention id="…">` tag holding the mentioned user\'s ID.',
  example: "Deployed to staging, ready for review.",
});

export const createActivityBody = z.object({
  taskId: activityTaskId,
  message: z.string().nullable().openapi({
    description:
      "Free-text body stored as the activity content. Null for events whose meaning is in eventData.",
    example: null,
  }),
  type: z.string().openapi({
    description:
      "Event kind, such as `status_changed` or `assignee_changed`. `comment` is rejected; use the comment endpoints instead.",
    example: "status_changed",
  }),
  eventData: z
    .record(z.string(), z.unknown())
    .nullable()
    .optional()
    .openapi({
      description:
        "Type-specific payload stored alongside the event. Omit it or send null for no payload.",
      example: { oldStatus: "to-do", newStatus: "in-progress" },
    }),
});

export const createCommentBody = z.object({
  taskId: z.string().openapi({
    description: "ID of the task to comment on.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
  comment: commentText,
});

export const updateCommentBody = z.object({
  activityId: commentActivityId,
  comment: commentText,
});

export const deleteCommentBody = z.object({ activityId: commentActivityId });
