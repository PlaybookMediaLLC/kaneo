import { eq } from "drizzle-orm";
import db from "../database";
import { projectTable, taskTable } from "../database/schema";
import { subscribeToEvent } from "../events";
import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import clearNotifications from "./controllers/clear-notifications";
import createNotification from "./controllers/create-notification";
import deleteNotification from "./controllers/delete-notification";
import getNotifications from "./controllers/get-notifications";
import markAllNotificationsAsRead from "./controllers/mark-all-notifications-as-read";
import setNotificationRead from "./controllers/set-notification-read";
import {
  bulkResultSchema,
  notificationListSchema,
  notificationSchema,
} from "./response";
import {
  createNotificationBody,
  notificationParam,
  notificationWorkspaceQuery,
} from "./schema";

const accessNote =
  " Notifications about a task count only while the user is a member of the task's workspace, can access its project and has the `task:read` workspace permission; notifications about a workspace need membership and `workspace:read`. Archived workspaces hide their notifications. With an API key, the key must also grant those permissions.";

const listNotificationsRoute = createRoute({
  method: "get",
  operationId: "listNotifications",
  path: "/",
  tags: ["Notifications"],
  summary: "List notifications",
  request: { query: notificationWorkspaceQuery },
  description: `Lists the current user's 50 most recent notifications, read and unread, newest first. There is no pagination. When \`workspaceId\` is set, the workspace filter is applied before the limit.${accessNote}`,
  responses: {
    200: jsonResponse(
      "Up to 50 notifications, newest first",
      notificationListSchema,
    ),
  },
});

const createNotificationRoute = createRoute({
  method: "post",
  operationId: "createNotification",
  path: "/",
  tags: ["Notifications"],
  summary: "Create notification",
  description:
    "Creates a notification for the current user. Most notifications are raised by the server from task, comment, time tracking and workspace events; this endpoint lets integrations add their own. Returns null without creating anything when the type belongs to a category the user turned off in notification preferences, or when the linked task or workspace is not readable by the user. A created notification publishes a `notification.created` event. A notification linked to a task or workspace is also sent to the user's email, ntfy, Gotify and webhook channels when their notification preferences have an active rule for that workspace that covers it; user-wide notifications stay in the app.",
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: createNotificationBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "The created notification, or null when the user has muted this notification type",
      notificationSchema.nullable(),
    ),
    400: errorResponse("The body failed validation"),
  },
});

const markAsReadRoute = createRoute({
  method: "patch",
  operationId: "markNotificationAsRead",
  path: "/{id}/read",
  tags: ["Notifications"],
  summary: "Mark notification read",
  description: `Marks one of the current user's notifications as read and returns it. Marking a read notification again changes nothing.${accessNote}`,
  request: { params: notificationParam },
  responses: {
    200: jsonResponse("The notification, now read", notificationSchema),
    404: errorResponse(
      "No notification with this ID belongs to the current user and is readable",
    ),
  },
});

const markAsUnreadRoute = createRoute({
  method: "patch",
  operationId: "markNotificationAsUnread",
  path: "/{id}/unread",
  tags: ["Notifications"],
  summary: "Mark notification unread",
  description: `Marks one of the current user's notifications as unread and returns it.${accessNote}`,
  request: { params: notificationParam },
  responses: {
    200: jsonResponse("The notification, now unread", notificationSchema),
    404: errorResponse(
      "No notification with this ID belongs to the current user and is readable",
    ),
  },
});

const markAllAsReadRoute = createRoute({
  method: "patch",
  operationId: "markAllNotificationsAsRead",
  path: "/read-all",
  tags: ["Notifications"],
  summary: "Mark all notifications read",
  request: { query: notificationWorkspaceQuery },
  description: `Marks all of the current user's notifications as read, or only those in one workspace when \`workspaceId\` is set. Succeeds even when nothing was unread.${accessNote}`,
  responses: {
    200: jsonResponse(
      "The notifications were marked as read",
      bulkResultSchema,
    ),
  },
});

const clearAllRoute = createRoute({
  method: "delete",
  operationId: "clearAllNotifications",
  path: "/clear-all",
  tags: ["Notifications"],
  summary: "Clear all notifications",
  request: { query: notificationWorkspaceQuery },
  description: `Permanently deletes all of the current user's notifications, read and unread, or only those in one workspace when \`workspaceId\` is set. Notifications the user cannot currently read are kept. This cannot be undone.${accessNote}`,
  responses: {
    200: jsonResponse("The notifications were deleted", bulkResultSchema),
  },
});

const clearReadRoute = createRoute({
  method: "delete",
  operationId: "clearReadNotifications",
  path: "/clear-read",
  tags: ["Notifications"],
  summary: "Clear read notifications",
  request: { query: notificationWorkspaceQuery },
  description: `Permanently deletes the current user's read notifications, or only those in one workspace when \`workspaceId\` is set. Unread notifications and notifications the user cannot currently read are kept. This cannot be undone.${accessNote}`,
  responses: {
    200: jsonResponse("The read notifications were deleted", bulkResultSchema),
  },
});

const deleteNotificationRoute = createRoute({
  method: "delete",
  operationId: "deleteNotification",
  path: "/{id}",
  tags: ["Notifications"],
  summary: "Delete notification",
  description: `Permanently deletes one of the current user's notifications. This cannot be undone.${accessNote}`,
  request: { params: notificationParam },
  responses: {
    200: jsonResponse("The notification was deleted", bulkResultSchema),
    404: errorResponse(
      "No notification with this ID belongs to the current user and is readable",
    ),
  },
});

const notification = apiRouter()
  .openapi(listNotificationsRoute, async (c) =>
    c.json(
      await getNotifications(
        c.get("userId"),
        c.req.valid("query").workspaceId,
        c.get("apiKey")?.permissions,
      ),
      200,
    ),
  )
  .openapi(createNotificationRoute, async (c) => {
    const {
      title,
      message,
      type,
      eventData,
      relatedEntityId,
      relatedEntityType,
    } = c.req.valid("json");
    return c.json(
      await createNotification({
        userId: c.get("userId"),
        title,
        content: message,
        type,
        eventData,
        resourceId: relatedEntityId,
        resourceType: relatedEntityType,
      }),
      200,
    );
  })
  .openapi(markAsReadRoute, async (c) =>
    c.json(
      await setNotificationRead(
        c.req.valid("param").id,
        c.get("userId"),
        true,
        c.get("apiKey")?.permissions,
      ),
      200,
    ),
  )
  .openapi(markAsUnreadRoute, async (c) =>
    c.json(
      await setNotificationRead(
        c.req.valid("param").id,
        c.get("userId"),
        false,
        c.get("apiKey")?.permissions,
      ),
      200,
    ),
  )
  .openapi(markAllAsReadRoute, async (c) =>
    c.json(
      await markAllNotificationsAsRead(
        c.get("userId"),
        c.req.valid("query").workspaceId,
        c.get("apiKey")?.permissions,
      ),
      200,
    ),
  )
  .openapi(clearAllRoute, async (c) =>
    c.json(
      await clearNotifications(
        c.get("userId"),
        c.req.valid("query").workspaceId,
        false,
        c.get("apiKey")?.permissions,
      ),
      200,
    ),
  )
  .openapi(clearReadRoute, async (c) =>
    c.json(
      await clearNotifications(
        c.get("userId"),
        c.req.valid("query").workspaceId,
        true,
        c.get("apiKey")?.permissions,
      ),
      200,
    ),
  )
  .openapi(deleteNotificationRoute, async (c) =>
    c.json(
      await deleteNotification(
        c.req.valid("param").id,
        c.get("userId"),
        c.get("apiKey")?.permissions,
      ),
      200,
    ),
  );

subscribeToEvent<{
  taskId: string;
  userId: string;
  currentUserId?: string;
  title: string;
  projectId: string;
}>("task.created", async (data) => {
  if (data.userId && data.userId !== data.currentUserId) {
    const [project] = await db
      .select({ workspaceId: projectTable.workspaceId })
      .from(projectTable)
      .where(eq(projectTable.id, data.projectId))
      .limit(1);

    await createNotification({
      userId: data.userId,
      type: "task_created",
      eventData: {
        taskTitle: data.title,
        projectId: data.projectId,
        workspaceId: project?.workspaceId ?? null,
      },
      resourceId: data.taskId,
      resourceType: "task",
    });
  }
});

subscribeToEvent<{
  workspaceId: string;
  workspaceName: string;
  ownerEmail: string;
  ownerId?: string;
}>("workspace.created", async (data) => {
  if (data.ownerId) {
    await createNotification({
      userId: data.ownerId,
      type: "workspace_created",
      eventData: {
        workspaceName: data.workspaceName,
      },
      resourceId: data.workspaceId,
      resourceType: "workspace",
    });
  }
});

subscribeToEvent<{
  taskId: string;
  userId: string;
  oldStatus: string;
  newStatus: string;
  title: string;
  assigneeId?: string;
}>("task.status_changed", async (data) => {
  if (data.assigneeId && data.assigneeId !== data.userId) {
    const [task] = await db
      .select({ projectId: taskTable.projectId })
      .from(taskTable)
      .where(eq(taskTable.id, data.taskId))
      .limit(1);

    const [project] = task
      ? await db
          .select({ workspaceId: projectTable.workspaceId })
          .from(projectTable)
          .where(eq(projectTable.id, task.projectId))
          .limit(1)
      : [];

    await createNotification({
      userId: data.assigneeId,
      type: "task_status_changed",
      eventData: {
        taskTitle: data.title,
        oldStatus: data.oldStatus,
        newStatus: data.newStatus,
        projectId: task?.projectId ?? null,
        workspaceId: project?.workspaceId ?? null,
      },
      resourceId: data.taskId,
      resourceType: "task",
    });
  }
});

subscribeToEvent<{
  taskId: string;
  userId?: string;
  oldAssignee: string | null;
  newAssignee: string;
  newAssigneeId: string;
  title: string;
}>("task.assignee_changed", async (data) => {
  if (data.newAssigneeId && data.newAssigneeId !== data.userId) {
    const [task] = await db
      .select({ projectId: taskTable.projectId })
      .from(taskTable)
      .where(eq(taskTable.id, data.taskId))
      .limit(1);

    const [project] = task
      ? await db
          .select({ workspaceId: projectTable.workspaceId })
          .from(projectTable)
          .where(eq(projectTable.id, task.projectId))
          .limit(1)
      : [];

    await createNotification({
      userId: data.newAssigneeId,
      type: "task_assignee_changed",
      eventData: {
        taskTitle: data.title,
        projectId: task?.projectId ?? null,
        workspaceId: project?.workspaceId ?? null,
      },
      resourceId: data.taskId,
      resourceType: "task",
    });
  }
});

subscribeToEvent<{
  timeEntryId: string;
  taskId: string;
  userId: string;
  taskOwnerId?: string;
  taskTitle?: string;
}>("time-entry.created", async (data) => {
  if (data.taskOwnerId && data.taskOwnerId !== data.userId) {
    const [task] = await db
      .select({ projectId: taskTable.projectId })
      .from(taskTable)
      .where(eq(taskTable.id, data.taskId))
      .limit(1);

    const [project] = task
      ? await db
          .select({ workspaceId: projectTable.workspaceId })
          .from(projectTable)
          .where(eq(projectTable.id, task.projectId))
          .limit(1)
      : [];

    await createNotification({
      userId: data.taskOwnerId,
      type: "time_entry_created",
      eventData: {
        taskTitle: data.taskTitle ?? null,
        projectId: task?.projectId ?? null,
        workspaceId: project?.workspaceId ?? null,
      },
      resourceId: data.taskId,
      resourceType: "task",
    });
  }
});

export default notification;
