import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import type { BoardId } from "@kaneo/ids";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, responseTimestamp, z } from "../../openapi";
import { inAppNotifications } from "../../database/quills/schema/notifications";
import { posts } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import { idList as queryIdList } from "../feedback/post-filters";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  postVisible,
  principalOf,
  stageOf,
  viewerFor,
  visibleBoards,
  type Viewer,
} from "../portal/feedback/viewer";

// The identified visitor's own activity on requests they follow (RFC 0005): replies and status
// changes, from the in-app notifications that the job worker writes. Each read rechecks that the
// visitor can still see the request, so a post that became private drops out of the feed.

const LIMIT = 50;
const item = z.object({
  id: z.string().openapi({
    description: "The activity item ID (an in-app notification)",
    example: "notification_01m8rxfrbhfzr9r837k90wcggm",
  }),
  postId: z.string().openapi({
    description: "The request (post) the activity is about",
    example: "post_01m8rxfrbhfzr9r837k90wcggm",
  }),
  title: z.string().openapi({
    description: "The post's current title",
    example: "Export boards to CSV",
  }),
  kind: z.enum(["reply", "status", "shipped"]).openapi({
    description:
      "reply: a new comment. status: a status change. shipped: a status change whose post now has a complete status.",
    example: "status",
  }),
  summary: z.string().openapi({
    description: "The notification text, or its title when it has no body",
    example: "Status changed to Planned",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the activity happened",
    example: "2026-11-30T14:05:00.000Z",
  }),
  unread: z.boolean().openapi({
    description: "Whether the visitor has not read the item yet",
    example: true,
  }),
});
const unreadCountField = z.number().openapi({
  description:
    "Number of unread, unarchived items on requests the visitor can still see",
  example: 3,
});

const activityScopeQuery = z.object({
  boardIds: queryIdList("board"),
});

/** The caller's live notifications on posts that the caller can still see (optionally scoped to boardIds). */
async function visible(
  db: Database,
  viewer: Viewer,
  boardIds?: readonly BoardId[],
) {
  const boards = await visibleBoards(db, viewer);
  const allowed = boardIds ? new Set(boardIds) : null;
  const scopedIds = allowed
    ? boards.filter((board) => allowed.has(board.id)).map((board) => board.id)
    : boards.map((board) => board.id);
  return and(
    eq(inAppNotifications.principalId, principalOf(viewer)),
    isNull(inAppNotifications.archivedAt),
    postVisible(viewer, scopedIds),
  )!;
}
/** Newest first, at most 50; `ids` narrows to those items. */
async function visibleActivity(
  db: Database,
  viewer: Viewer,
  ids?: string[],
  boardIds?: readonly BoardId[],
) {
  return db
    .select({
      id: inAppNotifications.id,
      postId: inAppNotifications.postId,
      type: inAppNotifications.type,
      title: inAppNotifications.title,
      body: inAppNotifications.body,
      readAt: inAppNotifications.readAt,
      createdAt: inAppNotifications.createdAt,
      postTitle: posts.title,
      statusSlug: postStatuses.slug,
      statusCategory: postStatuses.category,
    })
    .from(inAppNotifications)
    .innerJoin(posts, eq(posts.id, inAppNotifications.postId))
    .leftJoin(postStatuses, eq(postStatuses.id, posts.statusId))
    .where(
      and(
        await visible(db, viewer, boardIds),
        ...(ids ? [inArray(inAppNotifications.id, ids as never)] : []),
      ),
    )
    .orderBy(desc(inAppNotifications.createdAt), desc(inAppNotifications.id))
    .limit(LIMIT);
}
type Row = Awaited<ReturnType<typeof visibleActivity>>[number];
const toItem = (row: Row): z.infer<typeof item> => ({
  id: row.id,
  postId: row.postId!,
  title: row.postTitle,
  kind:
    row.type === "comment_created"
      ? "reply"
      : stageOf(
            row.statusCategory
              ? { slug: row.statusSlug!, category: row.statusCategory }
              : null,
          ) === "shipped"
        ? "shipped"
        : "status",
  summary: row.body ?? row.title,
  createdAt: row.createdAt,
  unread: row.readAt === null,
});
async function unreadCount(
  db: Database,
  viewer: Viewer,
  boardIds?: readonly BoardId[],
) {
  const [row] = await db
    .select({ n: count() })
    .from(inAppNotifications)
    .innerJoin(posts, eq(posts.id, inAppNotifications.postId))
    .where(
      and(
        await visible(db, viewer, boardIds),
        isNull(inAppNotifications.readAt),
      ),
    );
  return row?.n ?? 0;
}

const listActivity = defineQuillsRoute({
  audience: "widget",
  method: "get",
  path: "/widget/activity",
  operationId: "listQuillsWidgetActivity",
  summary: "List the visitor's activity on requests they follow",
  description:
    "Lists replies and status changes on requests that the identified visitor follows, newest first, at most 50; there is no pagination. Only requests the visitor can still see are listed, and archived items are left out. Send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>`. Empty for a visitor without a profile.",
  action: "read",
  query: activityScopeQuery,
  response: z.object({
    items: z
      .array(item)
      .openapi({ description: "Activity items, newest first" }),
    unreadCount: unreadCountField,
  }),
  responseDescription: "The visitor's activity",
  handler: async ({ db, caller, query }) => {
    const viewer = await viewerFor(db, "widget", caller);
    if (!viewer.principalId) return { items: [], unreadCount: 0 };
    const rows = await visibleActivity(db, viewer, undefined, query.boardIds);
    return {
      items: rows.map(toItem),
      unreadCount: await unreadCount(db, viewer, query.boardIds),
    };
  },
});

const readActivity = defineQuillsRoute({
  audience: "widget",
  method: "put",
  path: "/widget/activity/{activityId}/read",
  operationId: "markQuillsWidgetActivityRead",
  summary: "Mark one activity item read",
  description:
    "Marks one of the visitor's activity items read. Idempotent. Only the visitor's own item on a request they can still see. Send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>`. Records no event. Limited to 300 requests per client IP and workspace per 10 minutes.",
  action: "update",
  rateLimit: { limit: 300, windowSeconds: 600 },
  params: z.object({
    activityId: flexibleToTypeIdSchema("notification").openapi({
      description: "The activity item ID",
      example: "notification_01m8rxfrbhfzr9r837k90wcggm",
    }),
  }),
  query: activityScopeQuery,
  response: z.object({
    item: item.openapi({ description: "The item, now read" }),
    unreadCount: unreadCountField,
  }),
  responseDescription: "The item and the visitor's unread count",
  errors: {
    404: "No such item of the visitor's on a request the visitor can see",
  },
  event: { none: "The caller's own read mark; no shared record changes" },
  handler: async ({ db, caller, params, query }) => {
    const viewer = await viewerFor(db, "widget", caller);
    if (!viewer.principalId)
      throw new HTTPException(404, { message: "Activity not found" });
    const [row] = await visibleActivity(
      db,
      viewer,
      [params.activityId],
      query.boardIds,
    );
    if (!row) throw new HTTPException(404, { message: "Activity not found" });
    if (!row.readAt)
      await db
        .update(inAppNotifications)
        .set({ readAt: new Date() })
        .where(
          and(
            eq(inAppNotifications.id, row.id),
            eq(inAppNotifications.principalId, principalOf(viewer)),
          ),
        );
    return {
      item: { ...toItem(row), unread: false },
      unreadCount: await unreadCount(db, viewer, query.boardIds),
    };
  },
});

export default apiRouter()
  .openapi(...listActivity)
  .openapi(...readActivity);
