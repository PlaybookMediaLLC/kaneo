import {
  and,
  asc,
  count,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import type { TypeId } from "@kaneo/ids";
import {
  apiRouter,
  nullableResponseTimestamp,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import {
  postCommentEditHistory,
  postCommentReactions,
  postComments,
  posts,
} from "../../database/quills/schema/posts";
import {
  defineQuillsRoute,
  type Database,
  type QuillsActor,
} from "../framework/define-route";
import { assertQuillsItemShare } from "../framework/item-share-access";
import { recordActivity } from "./activity";
import { lockMergeTarget, recount } from "./thread-counts";
import {
  findComment,
  findPost,
  loadProjects,
  notFound,
  notTest,
} from "./visibility";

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
const pinParams = postParams.extend(commentParams.shape);
const content = z.string().trim().min(1).max(5000).openapi({
  description: "Comment text, 1 to 5,000 characters after trimming",
  example: "Thanks! This is planned for the March release.",
});
/** 404 for a comment that is missing or deleted, or whose post is deleted or hidden from the caller. */
const commentNotFound =
  "Comment not found or deleted, or its post is deleted or on a board the caller cannot see";

const reactions = z
  .array(
    z.object({
      emoji: z.string().openapi({ description: "The emoji", example: "👍" }),
      count: z.number().openapi({
        description: "Number of people who reacted with this emoji",
        example: 3,
      }),
      reacted: z.boolean().openapi({
        description: "Whether the caller reacted with this emoji",
      }),
    }),
  )
  .openapi({
    description:
      "Reaction counts per emoji, sorted by emoji; test customers' reactions are left out",
  });
const commentSchema = z.object({
  id: z.string().openapi({
    description: "Comment ID",
    example: "post_comment_01jd3kf1m3p5r7t9w1y3a5c7e9",
  }),
  postId: z.string().openapi({
    description: "ID of the post the comment is on",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  parentId: z.string().nullable().openapi({
    description:
      "ID of the comment this one replies to; null for a root-level comment",
    example: null,
  }),
  principalId: z.string().openapi({
    description: "Principal ID of the author",
    example: "principal_01jd3kd8j0m2p4r6t8w0y2a4c6",
  }),
  authorName: z.string().nullable().openapi({
    description: "Display name of the author; null when the author has none",
    example: "Sam Rivera",
  }),
  authorAvatarUrl: z.string().nullable().openapi({
    description:
      "Avatar image URL of the author; null when the author has none",
    example: "https://example.com/avatars/sam.png",
  }),
  content: z.string().openapi({
    description: "Comment text; empty for a deleted comment",
    example: "Thanks! This is planned for the March release.",
  }),
  isTeamMember: z.boolean().openapi({
    description: "Whether a teammate wrote the comment",
  }),
  isPrivate: z.boolean().openapi({
    description:
      "Whether the comment is an internal note that only teammates see",
  }),
  moderationState: z.string().openapi({
    description:
      "Moderation state. `published`: visible. `pending`: waits for review; a rejected comment stays `pending` and gets `deletedAt`.",
    example: "published",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the comment was created",
    example: "2026-11-19T08:04:11.000Z",
  }),
  updatedAt: nullableResponseTimestamp.openapi({
    description: "When the comment was last edited; null when never edited",
    example: null,
  }),
  deletedAt: nullableResponseTimestamp.openapi({
    description: "When the comment was deleted; null when not deleted",
    example: null,
  }),
  isRemovedByTeam: z.boolean().openapi({
    description: "Whether someone other than the author deleted the comment",
  }),
  reactions,
});

/** Reaction counts per comment, without test customers. */
async function reactionsFor(
  db: Database,
  actor: QuillsActor,
  ids: TypeId<"post_comment">[],
) {
  if (!ids.length) return [];
  return db
    .select({
      commentId: postCommentReactions.commentId,
      emoji: postCommentReactions.emoji,
      count: count(),
      reacted: sql<boolean>`bool_or(${postCommentReactions.principalId} = ${sql.param(actor.principalId, postCommentReactions.principalId)})`,
    })
    .from(postCommentReactions)
    .where(
      and(
        inArray(postCommentReactions.commentId, ids),
        notTest(postCommentReactions.principalId),
      ),
    )
    .groupBy(postCommentReactions.commentId, postCommentReactions.emoji)
    .orderBy(asc(postCommentReactions.emoji));
}

/** Comments in the response shape. A deleted comment keeps its place in the thread but not its text. */
async function loadComments(
  db: Database,
  actor: QuillsActor,
  where: SQL,
  page = { offset: 0, limit: 1 },
) {
  const rows = await db
    .select({
      id: postComments.id,
      postId: postComments.postId,
      parentId: postComments.parentId,
      principalId: postComments.principalId,
      authorName: principal.displayName,
      authorAvatarUrl: principal.avatarUrl,
      content: postComments.content,
      isTeamMember: postComments.isTeamMember,
      isPrivate: postComments.isPrivate,
      moderationState: postComments.moderationState,
      createdAt: postComments.createdAt,
      updatedAt: postComments.updatedAt,
      deletedAt: postComments.deletedAt,
      deletedByPrincipalId: postComments.deletedByPrincipalId,
    })
    .from(postComments)
    .leftJoin(principal, eq(principal.id, postComments.principalId))
    .where(where)
    .orderBy(asc(postComments.createdAt), asc(postComments.id))
    .offset(page.offset)
    .limit(page.limit + 1);
  const items = rows.slice(0, page.limit);
  const counts = await reactionsFor(
    db,
    actor,
    items.map((row) => row.id),
  );
  return {
    items: items.map(({ deletedByPrincipalId, ...row }) => ({
      ...row,
      content: row.deletedAt ? "" : row.content,
      isRemovedByTeam:
        !!row.deletedAt &&
        !!deletedByPrincipalId &&
        deletedByPrincipalId !== row.principalId,
      reactions: counts
        .filter((reaction) => reaction.commentId === row.id)
        .map(({ emoji, count, reacted }) => ({ emoji, count, reacted })),
    })),
    nextOffset: rows.length > page.limit ? page.offset + page.limit : null,
  };
}

const loadComment = async (
  db: Database,
  actor: QuillsActor,
  id: TypeId<"post_comment">,
) => (await loadComments(db, actor, eq(postComments.id, id))).items[0]!;

/**
 * Moves the post's comment count, and recounts `target`, the post it is merged into, which the
 * caller locked with lockMergeTarget before its first write. Private and held comments, and
 * comments by or on test customers, never count, as in the source.
 */
export async function countComment(
  db: Database,
  comment: {
    postId: TypeId<"post">;
    principalId: TypeId<"principal">;
    isPrivate: boolean;
    moderationState: string;
  },
  delta: 1 | -1,
  target: TypeId<"post"> | null,
) {
  if (comment.isPrivate || comment.moderationState === "pending") return;
  await db
    .update(posts)
    .set({ commentCount: sql`greatest(0, ${posts.commentCount} + ${delta})` })
    .where(
      and(
        eq(posts.id, comment.postId),
        notTest(posts.principalId),
        notTest(comment.principalId),
      ),
    );
  if (target) await recount(db, target);
}

const commentEvent =
  (type: "comment.created" | "comment.deleted" | "comment.restored") =>
  (_input: unknown, result: { id: string; postId: string }) => ({
    type,
    entityType: "comment" as const,
    entityId: result.id,
    payload: { postId: result.postId },
  });

const listComments = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/comments",
  operationId: "listQuillsPostComments",
  summary: "List a post's comments, oldest first",
  description:
    "Lists every comment of the post, oldest first, with offset paging: a flat list where `parentId` builds the thread. Includes internal notes (marked `isPrivate`), pending comments and deleted comments, which keep their place without their text. Requires the `quills:read` permission and access to the post's board.",
  action: "read",
  allowItemScoped: "read",
  params: postParams,
  query: z.object({
    offset: pagingNumber(0, 1000000, 0).openapi({
      description:
        "Number of comments to skip before the page starts. Pass the previous response's `nextOffset` to get the next page.",
      example: 0,
    }),
    limit: pagingNumber(1, 100, 100).openapi({
      description: "Maximum number of comments to return in the page",
      example: 100,
    }),
  }),
  response: z.object({
    items: z
      .array(commentSchema)
      .openapi({ description: "Comments of this page, oldest first" }),
    nextOffset: z.number().nullable().openapi({
      description: "Offset of the next page; null when this is the last page",
      example: 100,
    }),
  }),
  responseDescription: "Comments",
  errors: {
    404: "Post not found, deleted, or on a board the caller cannot see",
    409: "Not returned by this operation",
  },
  load: loadProjects,
  handler: async ({
    db,
    actor,
    params,
    query,
    loaded: projects,
    isLimitedCollaborator,
  }) => {
    if (isLimitedCollaborator) {
      await assertQuillsItemShare(db, actor.userId, "post", params.postId);
    }
    const post = await findPost(
      db,
      params.postId,
      projects,
      false,
      Boolean(isLimitedCollaborator),
    );
    return loadComments(db, actor, eq(postComments.postId, post.id), query);
  },
});

const getComment = defineQuillsRoute({
  method: "get",
  path: "/comments/{commentId}",
  operationId: "getQuillsComment",
  summary: "Get a comment",
  description:
    "Returns one comment with its reaction counts. A deleted comment is 404. Requires the `quills:read` permission and access to the post's board.",
  action: "read",
  params: commentParams,
  response: commentSchema,
  responseDescription: "Comment",
  errors: { 404: commentNotFound, 409: "Not returned by this operation" },
  load: loadProjects,
  handler: async ({ db, actor, params, loaded: projects }) => {
    await findComment(db, params.commentId, projects);
    return loadComment(db, actor, params.commentId);
  },
});

const createComment = defineQuillsRoute({
  method: "post",
  path: "/posts/{postId}/comments",
  operationId: "createQuillsComment",
  summary: "Comment on a post",
  description:
    "Adds a published teammate comment; the caller is the author. A reply to an internal comment is internal too. Customer-visible comments require `quills:create`; internal notes also accept `quills:comment_internal` (collaborators), and a collaborator's public comment is 403. The parent must be a comment of the same post. A public comment counts toward the post's comment count (and the count of the post it was merged into) and sets the post's first team response time if not set yet. Records a `comment.created` event, which notifies the post's subscribers who follow comments and may read this one (in the app and by email, per their preferences).",
  action: ["comment_internal", "create"],
  allowItemScoped: "comment",
  callerActions: true,
  params: postParams,
  body: z.object({
    content,
    parentId: flexibleToTypeIdSchema("post_comment")
      .nullable()
      .optional()
      .openapi({
        description:
          "ID of the comment to reply to, on the same post; it may be deleted. Null or absent: a root-level comment.",
        example: "post_comment_01jd3kf1m3p5r7t9w1y3a5c7e9",
      }),
    isPrivate: z.boolean().default(false).openapi({
      description:
        "Whether the comment is an internal note that only teammates see. Default false; a reply to an internal note is always internal.",
    }),
  }),
  response: commentSchema,
  responseDescription: "Created comment",
  errors: {
    404: "Post not found, deleted, or on a board the caller cannot see, or the parent comment is not on this post",
    409: "Not returned by this operation",
  },
  event: commentEvent("comment.created"),
  load: loadProjects,
  handler: async ({
    db,
    actor,
    actions,
    params,
    body,
    loaded: projects,
    isLimitedCollaborator,
  }) => {
    if (isLimitedCollaborator) {
      await assertQuillsItemShare(db, actor.userId, "post", params.postId);
    }
    const post = await findPost(
      db,
      params.postId,
      projects,
      false,
      Boolean(isLimitedCollaborator),
    );
    const parent = body.parentId
      ? await findComment(
          db,
          body.parentId,
          projects,
          true,
          Boolean(isLimitedCollaborator),
        )
      : undefined;
    if (parent && parent.postId !== post.id) throw notFound("Parent comment");
    const isPrivate = body.isPrivate || !!parent?.isPrivate;
    if (!isPrivate && !actions.has("create")) {
      throw new HTTPException(403, {
        message: "Collaborators can only post internal notes",
      });
    }
    // Before the insert, which takes a key-share lock on the post.
    const target = await lockMergeTarget(db, post.id);
    const [comment] = await db
      .insert(postComments)
      .values({
        postId: post.id,
        parentId: parent?.id ?? null,
        principalId: actor.principalId,
        content: body.content,
        isTeamMember: true,
        isPrivate,
      })
      .returning();
    await countComment(db, comment!, 1, target);
    if (!comment!.isPrivate) {
      await db
        .update(posts)
        .set({
          firstTeamResponseAt: sql`coalesce(${posts.firstTeamResponseAt}, now())`,
        })
        .where(eq(posts.id, post.id));
    }
    return loadComment(db, actor, comment!.id);
  },
});

const updateComment = defineQuillsRoute({
  method: "patch",
  path: "/comments/{commentId}",
  operationId: "updateQuillsComment",
  summary: "Edit a comment",
  description:
    "Replaces a comment's text, including another author's comment. Keeps the previous text in the edit history with the editor, so an edit of another author's comment is recorded as a moderation edit. Replaces any rich-text version of the comment. Requires the `quills:update` permission and access to the post's board. Records a `comment.updated` event.",
  action: "update",
  params: commentParams,
  body: z.object({ content }),
  response: commentSchema,
  responseDescription: "Updated comment",
  errors: { 404: commentNotFound, 409: "Not returned by this operation" },
  event: ({ params }, result) => ({
    type: "comment.updated",
    entityType: "comment",
    entityId: params.commentId,
    payload: { postId: result.postId },
  }),
  load: loadProjects,
  handler: async ({ db, actor, params, body, loaded: projects }) => {
    const comment = await findComment(db, params.commentId, projects);
    await db.insert(postCommentEditHistory).values({
      commentId: comment.id,
      editorPrincipalId: actor.principalId,
      previousContent: comment.content,
      previousContentJson: comment.contentJson,
    });
    await db
      .update(postComments)
      // Rich content from the source no longer matches edited text.
      .set({ content: body.content, contentJson: null, updatedAt: new Date() })
      .where(eq(postComments.id, comment.id));
    return loadComment(db, actor, comment.id);
  },
});

const deleteComment = defineQuillsRoute({
  method: "delete",
  path: "/comments/{commentId}",
  operationId: "deleteQuillsComment",
  summary: "Delete a comment",
  description:
    "Soft-deletes a comment; it keeps its place in the thread without its text. Requires the `quills:update` permission and access to the post's board; another person's comment also needs `quills:delete` (403 otherwise). A pinned comment is unpinned. A counted comment is taken off the post's comment count. Records a `comment.deleted` event and a `comment.deleted` (own comment) or `comment.removed` (another person's) activity entry. Deleting an already deleted comment returns 404.",
  action: "update",
  callerActions: true,
  params: commentParams,
  response: commentSchema,
  responseDescription: "Deleted comment",
  errors: {
    404: "Comment not found or already deleted, or its post is deleted or on a board the caller cannot see",
    409: "Not returned by this operation",
  },
  event: commentEvent("comment.deleted"),
  load: loadProjects,
  handler: async ({ db, actor, params, loaded: projects, actions }) => {
    const comment = await findComment(db, params.commentId, projects);
    if (comment.principalId !== actor.principalId && !actions.has("delete"))
      throw new HTTPException(403, {
        message: "Deleting another person's comment needs the delete action",
      });
    const target = await lockMergeTarget(db, comment.postId);
    // The state in WHERE makes the second of two parallel deletes a 404, so the count moves once.
    const [row] = await db
      .update(postComments)
      .set({ deletedAt: new Date(), deletedByPrincipalId: actor.principalId })
      .where(
        and(eq(postComments.id, comment.id), isNull(postComments.deletedAt)),
      )
      .returning({ id: postComments.id });
    if (!row) throw notFound("Comment");
    await db
      .update(posts)
      .set({ pinnedCommentId: null })
      .where(
        and(
          eq(posts.id, comment.postId),
          eq(posts.pinnedCommentId, comment.id),
        ),
      );
    await countComment(db, comment, -1, target);
    await recordActivity(db, actor, comment.postId, {
      type:
        comment.principalId === actor.principalId
          ? "comment.deleted"
          : "comment.removed",
      metadata: {
        commentId: comment.id,
        commentAuthorPrincipalId: comment.principalId,
      },
    });
    return loadComment(db, actor, comment.id);
  },
});

const restoreComment = defineQuillsRoute({
  method: "post",
  path: "/comments/{commentId}/restore",
  operationId: "restoreQuillsComment",
  summary: "Restore a deleted comment",
  description:
    "Restores a soft-deleted comment and its text. A counted comment is added back to the post's comment count. It is not pinned again. Requires the `quills:delete` permission and access to the post's board. Records a `comment.restored` event and activity entry.",
  action: "delete",
  params: commentParams,
  response: commentSchema,
  responseDescription: "Restored comment",
  errors: {
    404: "Comment not found, or its post is deleted or on a board the caller cannot see",
    409: "The comment is not deleted",
  },
  event: commentEvent("comment.restored"),
  load: loadProjects,
  handler: async ({ db, actor, params, loaded: projects }) => {
    const comment = await findComment(db, params.commentId, projects, true);
    const target = await lockMergeTarget(db, comment.postId);
    const [row] = await db
      .update(postComments)
      .set({ deletedAt: null, deletedByPrincipalId: null })
      .where(
        and(eq(postComments.id, comment.id), isNotNull(postComments.deletedAt)),
      )
      .returning({ id: postComments.id });
    if (!row)
      throw new HTTPException(409, { message: "Comment is not deleted" });
    await countComment(db, comment, 1, target);
    await recordActivity(db, actor, comment.postId, {
      type: "comment.restored",
      metadata: {
        commentId: comment.id,
        commentAuthorPrincipalId: comment.principalId,
      },
    });
    return loadComment(db, actor, comment.id);
  },
});

const pin = <M extends "put" | "delete">(method: M) =>
  defineQuillsRoute({
    method,
    path: "/posts/{postId}/pinned-comment/{commentId}",
    operationId:
      method === "put" ? "setQuillsCommentPin" : "removeQuillsCommentPin",
    summary:
      method === "put"
        ? "Pin a comment as the post's official response"
        : "Unpin a post's pinned comment",
    description:
      method === "put"
        ? "Pins a comment as the post's official response, replacing the current pin. Only a public, root-level teammate comment can be pinned (409 otherwise). Idempotent: `changed` is false when the comment is already pinned. Requires the `quills:update` permission and access to the post's board. Records a `comment.pinned` event and activity entry when the pin changes."
        : "Unpins the comment if it is the post's pinned comment; a deleted comment can still be unpinned. Idempotent: `changed` is false when this comment is not the pinned one. Requires the `quills:update` permission and access to the post's board. Records a `comment.unpinned` event and activity entry when the pin changes.",
    action: "update",
    params: pinParams,
    response: z.object({
      changed: z.boolean().openapi({
        description: "Whether the request changed the post's pinned comment",
      }),
    }),
    responseDescription: "Pin result",
    errors: {
      404: "Post or comment not found, deleted, or on a board the caller cannot see, or the comment is not on this post",
      409:
        method === "put"
          ? "The comment is a reply, an internal note or not a teammate's comment"
          : "Not returned by this operation",
    },
    event: ({ params }, result) =>
      result.changed && {
        type: method === "put" ? "comment.pinned" : "comment.unpinned",
        entityType: "comment",
        entityId: params.commentId,
        payload: { postId: params.postId },
      },
    load: loadProjects,
    handler: async ({ db, actor, params, loaded: projects }) => {
      const post = await findPost(db, params.postId, projects);
      // A deleted comment can still be unpinned, never pinned.
      const comment = await findComment(
        db,
        params.commentId,
        projects,
        method === "delete",
      );
      if (comment.postId !== post.id) throw notFound("Comment");
      if (method === "delete") {
        const unpinned = await db
          .update(posts)
          .set({ pinnedCommentId: null })
          .where(
            and(eq(posts.id, post.id), eq(posts.pinnedCommentId, comment.id)),
          )
          .returning({ id: posts.id });
        if (!unpinned.length) return { changed: false };
        await recordActivity(db, actor, post.id, { type: "comment.unpinned" });
        return { changed: true };
      }
      if (comment.parentId || !comment.isTeamMember || comment.isPrivate)
        throw new HTTPException(409, {
          message: "Only a public, root-level teammate comment can be pinned",
        });
      const pinned = await db
        .update(posts)
        .set({ pinnedCommentId: comment.id })
        .where(
          and(
            eq(posts.id, post.id),
            or(
              isNull(posts.pinnedCommentId),
              ne(posts.pinnedCommentId, comment.id),
            ),
          ),
        )
        .returning({ id: posts.id });
      if (!pinned.length) return { changed: false };
      await recordActivity(db, actor, post.id, {
        type: "comment.pinned",
        metadata: { commentId: comment.id },
      });
      return { changed: true };
    },
  });

// One emoji, never free text: the source's shape check. MCP and the API accept any single emoji.
const element = String.raw`\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}]?[\u{FE0E}\u{FE0F}]?`;
const single = [
  new RegExp(`^${element}(?:\\u200D${element})*$`, "u"),
  /^\p{Regional_Indicator}{2}$/u,
  /^\u{1F3F4}\u{E0067}\u{E0062}(?:\u{E0065}\u{E006E}\u{E0067}|\u{E0073}\u{E0063}\u{E0074}|\u{E0077}\u{E006C}\u{E0073})\u{E007F}$/u,
  /^[0-9#*]\u{FE0F}?\u{20E3}$/u,
];
const isEmoji = (value: string) => single.some((shape) => shape.test(value));

const reaction = <M extends "put" | "delete">(method: M) =>
  defineQuillsRoute({
    method,
    path: "/comments/{commentId}/reactions",
    operationId:
      method === "put"
        ? "setQuillsCommentReaction"
        : "removeQuillsCommentReaction",
    summary:
      method === "put"
        ? "Add the caller's emoji reaction to a comment"
        : "Remove the caller's emoji reaction from a comment",
    description:
      method === "put"
        ? "Adds the caller's reaction with one emoji. Idempotent: `changed` is false when the caller already reacted with it. Requires the `quills:update` permission and access to the post's board. Records a `comment.reacted` event when a reaction was added."
        : "Removes the caller's reaction with this emoji. Accepts any stored value, so older reactions can be removed. Idempotent: `changed` is false when the caller had no such reaction. Requires the `quills:update` permission and access to the post's board. Records a `comment.unreacted` event when a reaction was removed.",
    action: "update",
    params: commentParams,
    query: z.object({
      emoji:
        method === "put"
          ? z
              .string()
              .min(1)
              .max(32)
              .refine(isEmoji, "A reaction must be a single emoji")
              .openapi({
                description:
                  "A single emoji, including skin-tone, ZWJ, flag and keycap sequences; never free text",
                example: "👍",
              })
          : z.string().min(1).max(32).openapi({
              description: "The emoji of the reaction to remove, as stored",
              example: "👍",
            }),
    }),
    response: z.object({
      changed: z.boolean().openapi({
        description: "Whether the request added or removed a reaction",
      }),
      reactions,
    }),
    responseDescription: "Reaction result",
    errors: { 404: commentNotFound, 409: "Not returned by this operation" },
    event: ({ params, query }, result) =>
      result.changed && {
        type: method === "put" ? "comment.reacted" : "comment.unreacted",
        entityType: "comment",
        entityId: params.commentId,
        payload: { emoji: query.emoji },
      },
    load: loadProjects,
    handler: async ({ db, actor, params, query, loaded: projects }) => {
      const comment = await findComment(db, params.commentId, projects);
      const key = and(
        eq(postCommentReactions.commentId, comment.id),
        eq(postCommentReactions.principalId, actor.principalId),
        eq(postCommentReactions.emoji, query.emoji),
      );
      const rows =
        method === "put"
          ? await db
              .insert(postCommentReactions)
              .values({
                commentId: comment.id,
                principalId: actor.principalId,
                emoji: query.emoji,
              })
              .onConflictDoNothing()
              .returning({ id: postCommentReactions.id })
          : await db
              .delete(postCommentReactions)
              .where(key)
              .returning({ id: postCommentReactions.id });
      const counts = await reactionsFor(db, actor, [comment.id]);
      return {
        changed: rows.length > 0,
        reactions: counts.map(({ emoji, count, reacted }) => ({
          emoji,
          count,
          reacted,
        })),
      };
    },
  });

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listComments)
  .openapi(...getComment)
  .openapi(...createComment)
  .openapi(...updateComment)
  .openapi(...deleteComment)
  .openapi(...restoreComment)
  .openapi(...pin("put"))
  .openapi(...pin("delete"))
  .openapi(...reaction("put"))
  .openapi(...reaction("delete"));
