import { and, count, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { PrincipalId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { inAppNotifications } from "../../database/quills/schema/notifications";
import { boards } from "../../database/quills/schema/boards";
import { posts } from "../../database/quills/schema/posts";
import { defineQuillsRoute } from "../framework/define-route";
import { boardVisible, loadProjects } from "../feedback/visibility";

// The caller's own inbox. `read` is enough: a viewer manages the notifications sent to them, and nobody else's.
const personal = {
  none: "The caller's own inbox state; no shared record changes.",
};
const params = z.object({
  notificationId: flexibleToTypeIdSchema("notification").openapi({
    description:
      "ID of one of the caller's notifications. Accepts the TypeID or its UUID.",
    example: "notification_01m8rz8mp3eshrhd1cxk5hp2pk",
  }),
});
const hidden =
  "A notification about a post that was deleted, or whose board the caller can no longer see, keeps its row but shows the title `Notification`, the body `This activity is no longer visible to you.` and no post or comment.";
const notification = z
  .object({
    id: z.string().openapi({
      description: "Notification ID (TypeID).",
      example: "notification_01m8rz8mp3eshrhd1cxk5hp2pk",
    }),
    type: z.string().openapi({
      description:
        "Kind of notification, for example `comment_created`, `post_status_changed` or `task_create_failed`. The same keys name the types in the notification preferences matrix.",
      example: "comment_created",
    }),
    title: z.string().openapi({
      description: "Short heading of the notification.",
      example: "New comment on Dark mode for the dashboard",
    }),
    body: z.string().nullable().openapi({
      description: "Text of the notification. Null when it has only a title.",
      example: "Jordan Lee: This would help our night shift a lot.",
    }),
    postId: z.string().nullable().openapi({
      description:
        "ID of the feedback post the notification is about (TypeID). Null when it isn't about a post or the post is hidden from the caller.",
      example: "post_01m8rz8mp3eshrhd1nt2x5sfqm",
    }),
    commentId: z.string().nullable().openapi({
      description:
        "ID of the comment the notification is about (TypeID). Null when it isn't about a comment or the post is hidden from the caller.",
      example: "post_comment_01m8rz8mp3eshrhd1wpq1mqfd9",
    }),
    readAt: z.string().nullable().openapi({
      description:
        "Time the caller marked the notification as read, in ISO 8601 UTC. Null while it's unread.",
      example: null,
    }),
    createdAt: z.string().openapi({
      description: "Time the notification was created, in ISO 8601 UTC.",
      example: "2026-03-14T09:26:53.000Z",
    }),
    post: z
      .object({
        id: z.string().openapi({
          description: "Post ID (TypeID).",
          example: "post_01m8rz8mp3eshrhd1nt2x5sfqm",
        }),
        title: z.string().openapi({
          description: "Current title of the post.",
          example: "Dark mode for the dashboard",
        }),
      })
      .nullable()
      .openapi({
        description:
          "The post the notification is about, with its current title. Null when it isn't about a post or the post is hidden from the caller.",
      }),
  })
  .openapi("QuillsNotification", {
    description: `An in-app notification sent to the caller. ${hidden}`,
  });
const changed = z.object({
  changed: z.boolean().openapi({
    description:
      "Whether this request changed the notification. False when it was already in that state.",
    example: true,
  }),
});
const counted = (description: string) =>
  z.object({
    count: z.number().openapi({ description, example: 4 }),
  });
const notFound = {
  404: "No notification with this ID belongs to the caller",
};
const mine = (principalId: PrincipalId) =>
  and(
    eq(inAppNotifications.principalId, principalId),
    isNull(inAppNotifications.archivedAt),
  );

const listNotifications = defineQuillsRoute({
  method: "get",
  path: "/notifications",
  operationId: "listQuillsNotifications",
  summary: "List the caller's Albus notifications",
  description: `Lists the caller's own in-app notifications that aren't archived, newest first, one page at a time with \`limit\` and \`offset\`. ${hidden} Nobody can read another teammate's notifications. Requires the \`read\` permission.`,
  action: "read",
  query: z.object({
    limit: z.coerce.number().int().min(1).max(100).default(20).openapi({
      description:
        "Maximum number of notifications to return, from 1 to 100. Defaults to 20.",
      example: 20,
    }),
    offset: z.coerce.number().int().min(0).max(100000).default(0).openapi({
      description:
        "Number of notifications to skip, from 0 to 100,000. Defaults to 0.",
      example: 0,
    }),
    unreadOnly: z.enum(["true", "false"]).default("false").openapi({
      description:
        "`true` returns only unread notifications; `false` returns read and unread ones. Defaults to `false`.",
      example: "true",
    }),
  }),
  response: z.object({
    notifications: z.array(notification).openapi({
      description: "One page of notifications, newest first.",
    }),
    total: z.number().openapi({
      description:
        "Number of notifications that match the filter, across all pages. Archived ones aren't counted.",
      example: 37,
    }),
    unreadCount: z.number().openapi({
      description:
        "Number of the caller's unread notifications that aren't archived, whatever the filter.",
      example: 4,
    }),
    hasMore: z.boolean().openapi({
      description: "Whether more notifications follow this page.",
      example: true,
    }),
  }),
  responseDescription: "One page of notifications, newest first",
  errors: { 403: "The caller lacks the `read` permission" },
  load: loadProjects,
  handler: async ({ db, actor, query, loaded }) => {
    const where =
      query.unreadOnly === "true"
        ? and(mine(actor.principalId), isNull(inAppNotifications.readAt))
        : mine(actor.principalId);
    const rows = await db
      .select({
        id: inAppNotifications.id,
        type: inAppNotifications.type,
        title: inAppNotifications.title,
        body: inAppNotifications.body,
        postId: inAppNotifications.postId,
        commentId: inAppNotifications.commentId,
        readAt: inAppNotifications.readAt,
        createdAt: inAppNotifications.createdAt,
        postTitle: posts.title,
        boardId: boards.id,
      })
      .from(inAppNotifications)
      .leftJoin(
        posts,
        and(eq(posts.id, inAppNotifications.postId), isNull(posts.deletedAt)),
      )
      .leftJoin(boards, and(eq(boards.id, posts.boardId), boardVisible(loaded)))
      .where(where)
      .orderBy(desc(inAppNotifications.createdAt), desc(inAppNotifications.id))
      .limit(query.limit)
      .offset(query.offset);
    const [total] = await db
      .select({ n: count() })
      .from(inAppNotifications)
      .where(where);
    const [unread] = await db
      .select({ n: count() })
      .from(inAppNotifications)
      .where(and(mine(actor.principalId), isNull(inAppNotifications.readAt)));
    return {
      notifications: rows.map((row) => {
        const denied = row.postId !== null && (!row.boardId || !row.postTitle);
        return {
          id: row.id,
          type: row.type,
          title: denied ? "Notification" : row.title,
          body: denied
            ? "This activity is no longer visible to you."
            : row.body,
          postId: denied ? null : row.postId,
          commentId: denied ? null : row.commentId,
          readAt: row.readAt?.toISOString() ?? null,
          createdAt: row.createdAt.toISOString(),
          post:
            denied || !row.postId
              ? null
              : { id: row.postId, title: row.postTitle! },
        };
      }),
      total: total!.n,
      unreadCount: unread!.n,
      hasMore: query.offset + rows.length < total!.n,
    };
  },
});

const unreadCount = defineQuillsRoute({
  method: "get",
  path: "/notifications/unread-count",
  operationId: "getQuillsNotificationUnreadCount",
  summary: "Count the caller's unread Albus notifications",
  description:
    "Returns how many of the caller's notifications are unread and not archived, for a badge. Requires the `read` permission.",
  action: "read",
  response: counted(
    "Number of the caller's unread notifications that aren't archived.",
  ),
  responseDescription: "Unread notifications that are not archived",
  errors: { 403: "The caller lacks the `read` permission" },
  handler: async ({ db, actor }) => {
    const [row] = await db
      .select({ n: count() })
      .from(inAppNotifications)
      .where(and(mine(actor.principalId), isNull(inAppNotifications.readAt)));
    return { count: row!.n };
  },
});

/** Sets one notification's timestamp when it is still empty. 404 when the caller does not own it. */
const setOne = <Path extends string>(
  column: "readAt" | "archivedAt",
  operationId: string,
  path: Path,
  summary: string,
  description: string,
) =>
  defineQuillsRoute({
    method: "post",
    path,
    operationId,
    summary,
    description,
    action: "read",
    params,
    response: changed,
    responseDescription: "Whether the notification changed",
    errors: notFound,
    event: personal,
    handler: async ({ db, actor, params }) => {
      const own = and(
        eq(inAppNotifications.id, params.notificationId),
        eq(inAppNotifications.principalId, actor.principalId),
      );
      const rows = await db
        .update(inAppNotifications)
        .set({ [column]: new Date() })
        .where(and(own, isNull(inAppNotifications[column])))
        .returning({ id: inAppNotifications.id });
      if (rows.length) return { changed: true };
      const [row] = await db
        .select({ id: inAppNotifications.id })
        .from(inAppNotifications)
        .where(own);
      if (!row)
        throw new HTTPException(404, { message: "Notification not found" });
      return { changed: false };
    },
  });

const markRead = setOne(
  "readAt",
  "markQuillsNotificationRead",
  "/notifications/{notificationId}/read",
  "Mark one of the caller's Albus notifications as read",
  "Marks one of the caller's notifications as read, archived or not. Idempotent: a notification that's already read keeps its `readAt` and returns `changed: false`. Records no event, since it's the caller's own inbox state. Requires the `read` permission.",
);
const archive = setOne(
  "archivedAt",
  "archiveQuillsNotification",
  "/notifications/{notificationId}/archive",
  "Archive one of the caller's Albus notifications",
  "Archives one of the caller's notifications: it leaves the list and the counts but isn't marked as read. There's no route to unarchive it. Idempotent: a notification that's already archived returns `changed: false`. Records no event, since it's the caller's own inbox state. Requires the `read` permission.",
);

const markAllRead = defineQuillsRoute({
  method: "post",
  path: "/notifications/read-all",
  operationId: "markQuillsAllNotificationsRead",
  summary: "Mark all of the caller's Albus notifications as read",
  description:
    "Marks every unread notification of the caller that isn't archived as read. Records no event, since it's the caller's own inbox state. Requires the `read` permission.",
  action: "read",
  response: counted("Number of notifications this request marked as read."),
  responseDescription: "Notifications marked as read",
  errors: { 403: "The caller lacks the `read` permission" },
  event: personal,
  handler: async ({ db, actor }) => ({
    count:
      (
        await db
          .update(inAppNotifications)
          .set({ readAt: new Date() })
          .where(
            and(mine(actor.principalId), isNull(inAppNotifications.readAt)),
          )
      ).rowCount ?? 0,
  }),
});

const archiveRead = defineQuillsRoute({
  method: "post",
  path: "/notifications/archive-read",
  operationId: "archiveQuillsReadNotifications",
  summary: "Archive the caller's read Albus notifications",
  description:
    "Archives every notification of the caller that's read and not yet archived; unread ones stay. Records no event, since it's the caller's own inbox state. Requires the `read` permission.",
  action: "read",
  response: counted("Number of notifications this request archived."),
  responseDescription: "Notifications archived",
  errors: { 403: "The caller lacks the `read` permission" },
  event: personal,
  handler: async ({ db, actor }) => ({
    count:
      (
        await db
          .update(inAppNotifications)
          .set({ archivedAt: new Date() })
          .where(
            and(mine(actor.principalId), isNotNull(inAppNotifications.readAt)),
          )
      ).rowCount ?? 0,
  }),
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listNotifications)
  .openapi(...unreadCount)
  .openapi(...markRead)
  .openapi(...archive)
  .openapi(...markAllRead)
  .openapi(...archiveRead);
