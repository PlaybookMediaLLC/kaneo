import { responseTimestamp, z } from "../openapi";

export const notificationSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the notification.",
      example: "pgqlv147s375jkb40jpobpnk",
    }),
    userId: z.string().openapi({
      description: "ID of the user the notification belongs to.",
      example: "vpptt8t3d7ft91y45poatb3p",
    }),
    title: z.string().nullable().openapi({
      description:
        "Title given when the notification was created through the API. Null for notifications raised by the server, whose text the client builds from `type` and `eventData`.",
      example: "Deploy finished",
    }),
    content: z.string().nullable().openapi({
      description:
        "Free-text body. Null for generated notifications, whose text the client renders from type and eventData.",
      example: "acme/website was deployed to production.",
    }),
    type: z.string().openapi({
      description:
        "Kind of notification. The server raises `task_created` (a task assigned to you was created), `workspace_created` (you created a workspace), `task_status_changed` (a task assigned to you changed status), `task_assignee_changed` (you were assigned a task), `time_entry_created` (someone tracked time on a task assigned to you), `due_date_reminder` (a task is due soon), `task_overdue` (a task is past its due date), `task_mention` (you were mentioned in a task or comment) and `task_comment` (someone commented on a task assigned to you). Notifications created through the API carry the type they were given, `info` by default.",
      example: "task_status_changed",
    }),
    eventData: z.unknown().openapi({
      description:
        "Type-specific data, or null. Server-raised task notifications carry `taskTitle` and usually `projectId` and `workspaceId`. `task_status_changed` adds `oldStatus` and `newStatus`, `task_comment` adds `commenterName` and `commentPreview` (the first 160 characters), `task_mention` adds `mentionerName`, reminders add `reminderType`, `leadTimeMinutes` and `dueDate`, and `workspace_created` carries `workspaceName`. In list responses, `projectId` and `workspaceId` of a task notification reflect the task's current project and workspace.",
      example: {
        taskTitle: "Fix login redirect",
        oldStatus: "to-do",
        newStatus: "in-progress",
        projectId: "cef5d6uaajgxwpe38vkp4khl",
        workspaceId: "cfklow33tpuxgpxko9nxqllg",
      },
    }),
    isRead: z.boolean().nullable().openapi({
      description:
        "Whether the user has marked the notification as read. New notifications start as `false`.",
      example: false,
    }),
    resourceId: z.string().nullable().openapi({
      description:
        "ID of the task or workspace the notification points at. Null for a user-wide notification.",
      example: "bkh59p9dpz3efjy7e59v55jd",
    }),
    resourceType: z.string().nullable().openapi({
      description:
        "Kind of resource `resourceId` points at: `task` or `workspace`. Null for a user-wide notification.",
      example: "task",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the notification was created, in UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the notification was last changed, in UTC.",
      example: "2026-11-18T11:05:00.000Z",
    }),
  })
  .openapi("Notification", {
    description:
      "An in-app notification for one user. Notifications about a task or workspace are visible only while the user can still read that resource.",
  });

export const notificationListSchema = z.array(notificationSchema);

export const bulkResultSchema = z
  .object({
    success: z.boolean().openapi({
      description: "Always `true` when the request succeeds.",
      example: true,
    }),
  })
  .openapi("NotificationBulkResult", {
    description: "Result of a notification change that returns no record.",
  });
