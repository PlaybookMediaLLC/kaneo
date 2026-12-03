import { and, count, desc, eq, isNull, sql, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { PostCommentId, PostId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import { postComments, posts } from "../../database/quills/schema/posts";
import {
  defineQuillsRoute,
  type AnyQuillsRoute,
} from "../framework/define-route";
import { page, pageQuery } from "./schemas";
import { readSettingsKey, writeSettingsKey } from "./settings-json";
import { lockMergeTarget, recount } from "./thread-counts";
import {
  boardVisible,
  loadProjects,
  notTest,
  onVisibleBoard,
  visiblePost,
} from "./visibility";
import { recordActivity } from "./activity";

type Db = Parameters<AnyQuillsRoute["handler"]>[0]["db"];

const postParams = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description: "Post ID, as a TypeID or a UUID",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});
const commentParams = z.object({
  commentId: flexibleToTypeIdSchema("post_comment").openapi({
    description: "Comment ID, as a TypeID or a UUID",
    example: "post_comment_01jd3kf1m3p5r7t9w1y3a5c7e9",
  }),
});
const reject = z.object({
  reason: z.string().trim().max(500).openapi({
    description:
      "Reason for the rejection, up to 500 characters. Recorded in the change event and the audit log; may be empty.",
    example: "Duplicate of an existing request",
  }),
});
const done = z.object({
  id: z.string().openapi({
    description: "ID of the post or comment that was moderated",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});
const requireApproval = z
  .enum(["none", "anonymous", "authenticated", "all"])
  .openapi({
    description:
      "Which new content waits for review unless a board's own rule says otherwise. `none`: nothing. `anonymous`: posts by people who are not signed in. `authenticated`: posts by signed-in people. `all`: every post and comment.",
  });
const moderationDefault = z.object({
  requireApproval,
  holdImages: z.boolean().openapi({
    description:
      "Image hold setting. It is stored and counts toward the moderation status `enabled` flag.",
  }),
  holdLinks: z.boolean().openapi({
    description: "Hold a post or comment whose text contains a link",
  }),
  holdSpam: z.boolean().openapi({
    description:
      "Hold a post or comment that the spam rules flag (links, phrases, shouting, repetition)",
  }),
  holdSensitive: z.boolean().openapi({
    description:
      "Hold a post or comment that shows an email, a phone or card number, an IBAN or a secret key. With AI configured, a customer post's images are checked after it commits, and a sensitive image returns the post to review.",
  }),
});
const DEFAULT: z.output<typeof moderationDefault> = {
  requireApproval: "none",
  holdImages: false,
  holdLinks: false,
  holdSpam: false,
  holdSensitive: false,
};
const resolveDefault = (value: unknown) => ({
  ...DEFAULT,
  ...moderationDefault.partial().safeParse(value).data,
});
const notPending = (what: string) =>
  new HTTPException(409, { message: `${what} is not awaiting review` });
const reasonPayload = ({
  body,
}: {
  body: { reason: string };
}): Record<string, string> => (body.reason ? { reason: body.reason } : {});

/** Locks a pending post on a visible live board. Test-customer posts can be moderated by ID, as in the source. */
async function lockPendingPost(db: Db, id: PostId, projects: string[]) {
  const [post] = await db
    .select({ state: posts.moderationState })
    .from(posts)
    .where(
      and(eq(posts.id, id), isNull(posts.deletedAt), onVisibleBoard(projects)),
    )
    .for("update");
  if (!post) throw new HTTPException(404, { message: "Post not found" });
  if (post.state !== "pending") throw notPending("Post");
}

// The Requests parity plan, D2: a post hidden from its board is `archived`. The portal and the
// widget show only published posts, so a hidden post stays in the team inbox only.
const setPostVisibility = defineQuillsRoute({
  method: "put",
  path: "/posts/{postId}/visibility",
  operationId: "setQuillsPostVisibility",
  summary: "Show a post on its board, to its author only, or hide it",
  description:
    "Moves a published post to `archived` (hidden from its board, so only the team sees it) or back to `published`. With `visible` and `authorOnly` the post stays published but only its author and the team see it. A post that waits for review uses approveQuillsPost instead. Requires the `quills:update` permission and access to the post's board. Records a `post.visibility_changed` event and, when author-only visibility changes, a `post.hidden` or `post.shown` activity entry. Repeating the same request changes nothing. Sends no mail or notification.",
  action: "update",
  params: postParams,
  body: z.object({
    visible: z.boolean().openapi({
      description:
        "Whether the post is shown: true publishes it, false moves it to `archived`",
    }),
    authorOnly: z.boolean().optional().openapi({
      description:
        "With `visible`: only the post's author and the team see it. Ignored when `visible` is false. Absent means false.",
    }),
  }),
  load: loadProjects,
  response: z.object({
    id: z.string().openapi({
      description: "Post ID",
      example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
    moderationState: z.string().openapi({
      description: "New moderation state: `published` or `archived`",
      example: "published",
    }),
    isHidden: z.boolean().openapi({
      description: "Whether only the author and the team see the post",
    }),
  }),
  responseDescription: "The post and its new moderation state",
  errors: {
    404: "Post not found, deleted, or on a board the caller cannot see",
    409: "The post is neither published nor archived, for example it waits for review",
  },
  event: ({ params }) => ({
    type: "post.visibility_changed",
    entityType: "post",
    entityId: params.postId,
    payload: { fields: "visibility" },
  }),
  handler: async ({ db, actor, params: { postId }, body, loaded }) => {
    const [post] = await db
      .select({ state: posts.moderationState, isHidden: posts.isHidden })
      .from(posts)
      .where(
        and(
          eq(posts.id, postId),
          isNull(posts.deletedAt),
          onVisibleBoard(loaded),
        ),
      )
      .for("update");
    if (!post) throw new HTTPException(404, { message: "Post not found" });
    if (post.state !== "published" && post.state !== "archived")
      throw new HTTPException(409, {
        message: "The post is neither published nor hidden",
      });
    const moderationState = body.visible ? "published" : "archived";
    const isHidden = body.visible && body.authorOnly === true;
    if (post.state !== moderationState || post.isHidden !== isHidden)
      await db
        .update(posts)
        .set({ moderationState, isHidden })
        .where(eq(posts.id, postId));
    if (post.isHidden !== isHidden)
      await recordActivity(db, actor, postId, {
        type: isHidden ? "post.hidden" : "post.shown",
      });
    return { id: postId, moderationState, isHidden };
  },
});

/** Locks a pending comment whose post is live and on a visible live board. */
async function lockPendingComment(
  db: Db,
  id: PostCommentId,
  projects: string[],
) {
  // No join: Postgres rejects the schema-qualified FOR UPDATE OF that a joined lock needs.
  const ofPost = (condition: SQL) =>
    sql`exists (select 1 from ${posts} where ${eq(posts.id, postComments.postId)} and ${condition})`;
  const [comment] = await db
    .select({
      state: postComments.moderationState,
      postId: postComments.postId,
      // Test-customer content stays out of public counts.
      counted: sql<boolean>`(not ${postComments.isPrivate} and ${notTest(postComments.principalId)} and ${ofPost(notTest(posts.principalId))})`,
    })
    .from(postComments)
    .where(
      and(
        eq(postComments.id, id),
        isNull(postComments.deletedAt),
        ofPost(and(isNull(posts.deletedAt), onVisibleBoard(projects))!),
      ),
    )
    .for("update");
  if (!comment) throw new HTTPException(404, { message: "Comment not found" });
  if (comment.state !== "pending") throw notPending("Comment");
  return comment;
}

const listPending = defineQuillsRoute({
  method: "get",
  path: "/moderation/pending",
  operationId: "listQuillsPendingModeration",
  summary: "List posts or comments that wait for review",
  description:
    "Lists pending posts or pending comments, newest first, with offset paging. Only content that the caller may see: deleted content, test-customer content and content on boards the caller cannot see (a board linked to projects needs access to one of them) are left out. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    type: z.enum(["post", "comment"]).default("post").openapi({
      description:
        "Queue to list. `post`: pending posts, returned in `posts`. `comment`: pending comments, returned in `comments`. Default `post`.",
    }),
    ...pageQuery,
  }),
  load: loadProjects,
  response: z.object({
    posts: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Post ID",
            example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
          }),
          title: z
            .string()
            .openapi({ description: "Post title", example: "Dark mode" }),
          content: z.string().openapi({
            description: "Post body text",
            example: "Please add a dark theme for night shifts.",
          }),
          createdAt: responseTimestamp.openapi({
            description: "When the post was created",
            example: "2026-11-18T14:32:05.000Z",
          }),
          boardId: z.string().openapi({
            description: "ID of the post's board",
            example: "board_01jd3k9p4s6v8x0z2b4d6f8h0j",
          }),
          boardName: z.string().openapi({
            description: "Name of the post's board",
            example: "Feature requests",
          }),
          authorName: z.string().nullable().openapi({
            description:
              "Display name of the author; null when the author has none",
            example: "Ada Park",
          }),
        }),
      )
      .openapi({
        description: "Pending posts when `type` is `post`; empty otherwise",
      }),
    comments: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Comment ID",
            example: "post_comment_01jd3kf1m3p5r7t9w1y3a5c7e9",
          }),
          content: z.string().openapi({
            description: "Comment text",
            example: "Same problem here, it blocks our rollout.",
          }),
          createdAt: responseTimestamp.openapi({
            description: "When the comment was created",
            example: "2026-11-19T08:04:11.000Z",
          }),
          postId: z.string().openapi({
            description: "ID of the post the comment is on",
            example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
          }),
          postTitle: z.string().openapi({
            description: "Title of the post the comment is on",
            example: "Dark mode",
          }),
          boardName: z.string().openapi({
            description: "Name of the post's board",
            example: "Feature requests",
          }),
          boardSlug: z.string().openapi({
            description: "URL slug of the post's board",
            example: "feature-requests",
          }),
          authorName: z.string().nullable().openapi({
            description:
              "Display name of the comment's author; null when the author has none",
            example: "Ada Park",
          }),
        }),
      )
      .openapi({
        description:
          "Pending comments when `type` is `comment`; empty otherwise",
      }),
    nextOffset: z.number().nullable().openapi({
      description: "Offset of the next page; null when this is the last page",
      example: 50,
    }),
  }),
  responseDescription: "One page of the requested queue",
  handler: async ({ db, query, loaded }) => {
    if (query.type === "post") {
      const { items, nextOffset } = page(
        await db
          .select({
            id: posts.id,
            title: posts.title,
            content: posts.content,
            createdAt: posts.createdAt,
            boardId: boards.id,
            boardName: boards.name,
            authorName: principal.displayName,
          })
          .from(posts)
          .innerJoin(boards, eq(boards.id, posts.boardId))
          .leftJoin(principal, eq(principal.id, posts.principalId))
          .where(and(eq(posts.moderationState, "pending"), visiblePost(loaded)))
          .orderBy(desc(posts.createdAt), desc(posts.id))
          .offset(query.offset)
          .limit(query.limit + 1),
        query,
      );
      return { posts: items, comments: [], nextOffset };
    }
    const { items, nextOffset } = page(
      await db
        .select({
          id: postComments.id,
          content: postComments.content,
          createdAt: postComments.createdAt,
          postId: posts.id,
          postTitle: posts.title,
          boardName: boards.name,
          boardSlug: boards.slug,
          authorName: principal.displayName,
        })
        .from(postComments)
        .innerJoin(posts, eq(posts.id, postComments.postId))
        .innerJoin(boards, eq(boards.id, posts.boardId))
        .leftJoin(principal, eq(principal.id, postComments.principalId))
        .where(
          and(
            eq(postComments.moderationState, "pending"),
            isNull(postComments.deletedAt),
            notTest(postComments.principalId),
            visiblePost(loaded),
          ),
        )
        .orderBy(desc(postComments.createdAt), desc(postComments.id))
        .offset(query.offset)
        .limit(query.limit + 1),
      query,
    );
    return { posts: [], comments: items, nextOffset };
  },
});

const getStatus = defineQuillsRoute({
  method: "get",
  path: "/moderation/status",
  operationId: "getQuillsModerationStatus",
  summary: "Get whether moderation is in use and how much waits for review",
  description:
    "Returns whether moderation is in use and how many posts and comments wait for review. Counts only content the caller may see, as listQuillsPendingModeration does. Requires the `quills:read` permission.",
  action: "read",
  load: loadProjects,
  response: z.object({
    enabled: z.boolean().openapi({
      description:
        "Whether moderation is in use: the workspace default holds content (`requireApproval` other than `none`, `holdImages` or `holdLinks`), a board the caller can see has its own moderation rule on, or content waits for review",
    }),
    pendingCount: z.number().openapi({
      description: "Number of pending posts plus pending comments",
      example: 3,
    }),
  }),
  responseDescription:
    "Moderation status over the content that the caller may see",
  handler: async ({ db, loaded }) => {
    const [pendingPosts] = await db
      .select({ n: count() })
      .from(posts)
      .where(and(eq(posts.moderationState, "pending"), visiblePost(loaded)));
    const [pendingComments] = await db
      .select({ n: count() })
      .from(postComments)
      .innerJoin(posts, eq(posts.id, postComments.postId))
      .where(
        and(
          eq(postComments.moderationState, "pending"),
          isNull(postComments.deletedAt),
          notTest(postComments.principalId),
          visiblePost(loaded),
        ),
      );
    const [gated] = await db
      .select({ n: count() })
      .from(boards)
      .where(
        and(
          boardVisible(loaded),
          sql`'on' in (${boards.access}->'moderation'->>'anonPosts', ${boards.access}->'moderation'->>'signedPosts', ${boards.access}->'moderation'->>'comments')`,
        ),
      );
    const defaults = resolveDefault(
      await readSettingsKey(db, "portalConfig", "moderationDefault"),
    );
    const pendingCount = pendingPosts!.n + pendingComments!.n;
    return {
      enabled:
        defaults.requireApproval !== "none" ||
        defaults.holdImages ||
        defaults.holdLinks ||
        pendingCount > 0 ||
        gated!.n > 0,
      pendingCount,
    };
  },
});

const approvePost = defineQuillsRoute({
  method: "post",
  path: "/moderation/posts/{postId}/approve",
  operationId: "approveQuillsPost",
  summary: "Publish a post that waits for review",
  description:
    "Moves a pending post to `published`. Requires the `quills:update` permission and access to the post's board. Records a `post.approved` event for later announcement handlers; this request itself sends no mail, webhook or notification.",
  action: "update",
  params: postParams,
  load: loadProjects,
  response: done,
  responseDescription: "The published post",
  errors: {
    404: "Post not found, deleted, or on a board the caller cannot see",
    409: "The post is not awaiting review",
  },
  event: ({ params }) => ({
    type: "post.approved",
    entityType: "post",
    entityId: params.postId,
  }),
  handler: async ({ db, params: { postId }, loaded }) => {
    await lockPendingPost(db, postId, loaded);
    await db
      .update(posts)
      .set({ moderationState: "published" })
      .where(eq(posts.id, postId));
    return { id: postId };
  },
});

// Rejection soft-deletes the post and keeps it pending, so a restore returns it to the queue.
const rejectPost = defineQuillsRoute({
  method: "post",
  path: "/moderation/posts/{postId}/reject",
  operationId: "rejectQuillsPost",
  summary: "Reject a post that waits for review",
  description:
    "Soft-deletes a pending post and keeps it `pending`, so restoring it returns it to the review queue. When the post was merged into another post, recounts that post's votes and comments. Requires the `quills:update` permission and access to the post's board. Records a `post.rejected` event with the reason. Sends no mail or notification.",
  action: "update",
  params: postParams,
  body: reject,
  load: loadProjects,
  response: done,
  responseDescription: "The rejected post",
  errors: {
    404: "Post not found, deleted, or on a board the caller cannot see",
    409: "The post is not awaiting review",
  },
  event: (input) => ({
    type: "post.rejected",
    entityType: "post",
    entityId: input.params.postId,
    payload: reasonPayload(input),
  }),
  handler: async ({ db, params: { postId }, loaded }) => {
    // Before lockPendingPost, so the post and its canonical post lock in ID order.
    const target = await lockMergeTarget(db, postId);
    await lockPendingPost(db, postId, loaded);
    await db
      .update(posts)
      .set({ deletedAt: new Date() })
      .where(eq(posts.id, postId));
    if (target) await recount(db, target);
    return { id: postId };
  },
});

const approveComment = defineQuillsRoute({
  method: "post",
  path: "/moderation/comments/{commentId}/approve",
  operationId: "approveQuillsComment",
  summary: "Publish a comment that waits for review",
  description:
    "Moves a pending comment to `published`. A public comment by a real (non-test) customer is added to its post's comment count, and to the count of the post it was merged into. Requires the `quills:update` permission and access to the post's board. Records a `comment.approved` event. Sends no mail or notification.",
  action: "update",
  params: commentParams,
  load: loadProjects,
  response: done,
  responseDescription: "The published comment",
  errors: {
    404: "Comment not found or deleted, or its post is deleted or on a board the caller cannot see",
    409: "The comment is not awaiting review",
  },
  event: ({ params }) => ({
    type: "comment.approved",
    entityType: "comment",
    entityId: params.commentId,
  }),
  handler: async ({ db, params: { commentId }, loaded }) => {
    const comment = await lockPendingComment(db, commentId, loaded);
    const target = await lockMergeTarget(db, comment.postId);
    await db
      .update(postComments)
      .set({ moderationState: "published" })
      .where(eq(postComments.id, commentId));
    if (comment.counted) {
      await db
        .update(posts)
        .set({ commentCount: sql`${posts.commentCount} + 1` })
        .where(eq(posts.id, comment.postId));
      // A merged post's comments also count on its canonical post.
      if (target) await recount(db, target);
    }
    return { id: commentId };
  },
});

const rejectComment = defineQuillsRoute({
  method: "post",
  path: "/moderation/comments/{commentId}/reject",
  operationId: "rejectQuillsComment",
  summary: "Reject a comment that waits for review",
  description:
    "Soft-deletes a pending comment and leaves it `pending`. Requires the `quills:update` permission and access to the post's board. Records a `comment.rejected` event with the reason. Sends no mail or notification.",
  action: "update",
  params: commentParams,
  body: reject,
  load: loadProjects,
  response: done,
  responseDescription: "The rejected comment",
  errors: {
    404: "Comment not found or deleted, or its post is deleted or on a board the caller cannot see",
    409: "The comment is not awaiting review",
  },
  event: (input) => ({
    type: "comment.rejected",
    entityType: "comment",
    entityId: input.params.commentId,
    payload: reasonPayload(input),
  }),
  handler: async ({ db, params: { commentId }, loaded }) => {
    await lockPendingComment(db, commentId, loaded);
    await db
      .update(postComments)
      .set({ deletedAt: new Date() })
      .where(eq(postComments.id, commentId));
    return { id: commentId };
  },
});

const setDefault = defineQuillsRoute({
  method: "put",
  path: "/moderation/default",
  operationId: "setQuillsModerationDefault",
  summary: "Set the workspace moderation default",
  description:
    "Sets which new posts and comments wait for review across the workspace. A board's own moderation rule overrides it. Changes only the moderation default; other portal settings stay as stored. An omitted hold flag keeps its stored value (false when never set). Requires the `quills:manage_settings` permission. Records a `settings.moderation_updated` event.",
  action: "manage_settings",
  body: z.object({
    requireApproval,
    holdImages: z.boolean().optional().openapi({
      description: "Image hold setting; absent keeps the stored value",
    }),
    holdLinks: z.boolean().optional().openapi({
      description:
        "Hold a post or comment whose text contains a link; absent keeps the stored value",
    }),
    holdSpam: z.boolean().optional().openapi({
      description:
        "Hold a post or comment that the spam rules flag; absent keeps the stored value",
    }),
    holdSensitive: z.boolean().optional().openapi({
      description:
        "Hold a post or comment that shows personal or secret data such as an email, a card number or a secret key; absent keeps the stored value",
    }),
  }),
  response: z.object({
    moderationDefault: moderationDefault.openapi({
      description: "The moderation default as stored after the change",
    }),
  }),
  responseDescription: "The stored moderation default",
  errors: { 409: "The stored portal settings are not a JSON object" },
  event: (_input, result) => ({
    type: "settings.moderation_updated",
    entityType: "settings",
    entityId: "moderation",
    payload: { requireApproval: result.moderationDefault.requireApproval },
  }),
  handler: async ({ db, body }) => ({
    moderationDefault: await writeSettingsKey(
      db,
      "portalConfig",
      "moderationDefault",
      (current) => {
        const stored = resolveDefault(current);
        return {
          requireApproval: body.requireApproval,
          holdImages: body.holdImages ?? stored.holdImages,
          holdLinks: body.holdLinks ?? stored.holdLinks,
          holdSpam: body.holdSpam ?? stored.holdSpam,
          holdSensitive: body.holdSensitive ?? stored.holdSensitive,
        };
      },
    ),
  }),
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listPending)
  .openapi(...getStatus)
  .openapi(...approvePost)
  .openapi(...rejectPost)
  .openapi(...setPostVisibility)
  .openapi(...approveComment)
  .openapi(...rejectComment)
  .openapi(...setDefault);
