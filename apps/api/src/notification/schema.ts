import { z } from "../openapi";

export const notificationWorkspaceQuery = z.object({
  workspaceId: z.string().min(1).optional().openapi({
    description:
      "ID of a workspace to limit the request to. Matches notifications about that workspace or about a task currently in it, plus user-wide notifications that point at no resource. Omit to include all workspaces.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
});

export const notificationParam = z.object({
  id: z.string().openapi({
    description: "ID of the notification.",
    example: "pgqlv147s375jkb40jpobpnk",
  }),
});

export const createNotificationBody = z.object({
  title: z.string().nullable().optional().openapi({
    description:
      "Title of the notification, stored as given. Null or omitted stores no title.",
    example: "Deploy finished",
  }),
  message: z.string().nullable().optional().openapi({
    description:
      "Free-text body, stored as the notification's `content`. Null or omitted stores no body.",
    example: "acme/website was deployed to production.",
  }),
  type: z.string().openapi({
    description:
      "Notification type, stored as given; an empty string is stored as `info`. The server raises `task_created`, `workspace_created`, `task_status_changed`, `task_assignee_changed`, `time_entry_created`, `due_date_reminder`, `task_overdue`, `task_mention` and `task_comment`. When the type belongs to a category the user turned off in notification preferences, nothing is created: `task_created` and `task_assignee_changed` follow `taskAssignmentEnabled`, `task_comment` and `task_mention` follow `taskCommentEnabled`, `task_status_changed` follows `taskStatusChangeEnabled`, and `due_date_reminder` and `task_overdue` follow `dueDateReminderEnabled`.",
    example: "info",
  }),
  eventData: z
    .record(z.string(), z.unknown())
    .nullable()
    .optional()
    .openapi({
      description:
        "Type-specific data stored with the notification and returned as `eventData`. Null or omitted stores none.",
      example: { taskTitle: "Fix login redirect" },
    }),
  relatedEntityId: z.string().optional().openapi({
    description:
      "ID of the task or workspace the notification points at, stored as `resourceId`. Set it together with `relatedEntityType`. Omit both for a user-wide notification.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
  relatedEntityType: z.string().optional().openapi({
    description:
      "Kind of resource `relatedEntityId` points at, stored as `resourceType`: `task` or `workspace`. Any other value, or setting only one of the two fields, makes the request return null without creating a notification.",
    example: "task",
  }),
});
