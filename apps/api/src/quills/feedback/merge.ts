import {
  and,
  asc,
  eq,
  inArray,
  isNotNull,
  isNull,
  type SQL,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { BoardId, PostId, TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { postActivity } from "../../database/quills/schema/activity";
import { principal } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import { postVotes, posts } from "../../database/quills/schema/posts";
import {
  defineQuillsRoute,
  type AnyQuillsRoute,
} from "../framework/define-route";
import {
  reparentLegacyPostLinks,
  reparentWorkItemLinks,
  restoreReparentedLinks,
} from "../links/lifecycle";
import { page, pageQuery } from "./schemas";
import { recount, uniqueVoters } from "./thread-counts";
import {
  loadProjects,
  notTest,
  onVisibleBoard,
  visibleBoard,
  visiblePost,
} from "./visibility";

type Db = Parameters<AnyQuillsRoute["handler"]>[0]["db"];

// Merge links a duplicate to its canonical post, as in Quackback's post.merge.ts:
// votes and comments stay on the duplicate and count on the canonical post (thread-counts.ts).

const params = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description: "Post ID, as a TypeID or a UUID",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});
const notFound = () => new HTTPException(404, { message: "Post not found" });
const conflict = (message: string) => new HTTPException(409, { message });

/** Locks the posts in ID order, so two merges over the same posts cannot deadlock. */
const lockPosts = (db: Db, ids: PostId[], where: SQL) =>
  db
    .select({
      id: posts.id,
      title: posts.title,
      voteCount: posts.voteCount,
      canonicalPostId: posts.canonicalPostId,
    })
    .from(posts)
    .where(and(inArray(posts.id, ids), where))
    .orderBy(asc(posts.id))
    .for("update");

const summary = z.object({
  id: z.string().openapi({
    description: "Post ID",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  title: z
    .string()
    .openapi({ description: "Post title", example: "Export reports to CSV" }),
  voteCount: z.number().openapi({
    description: "Current vote count of the post",
    example: 12,
  }),
  commentCount: z.number().openapi({
    description: "Current comment count of the post",
    example: 4,
  }),
  boardId: z.string().openapi({
    description: "ID of the post's board",
    example: "board_01jd3k9p4s6v8x0z2b4d6f8h0j",
  }),
  boardName: z.string().openapi({
    description: "Name of the post's board",
    example: "Feature requests",
  }),
  canonicalPostId: z.string().nullable().openapi({
    description:
      "ID of the post this post is already merged into; null when it is not merged",
    example: null,
  }),
});

const preview = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/merge-preview",
  operationId: "getQuillsPostMergePreview",
  summary: "Preview a merge of this post into another post",
  description:
    "Shows both posts and what their counts would be after merging the path post (the duplicate) into `into` (the canonical post). Changes nothing. Both posts must be visible to the caller: not deleted, not test-customer posts, on boards the caller can see. The merged vote count counts each voter once. A post cannot merge into itself (400). Requires the `quills:read` permission.",
  action: "read",
  params,
  query: z.object({
    into: flexibleToTypeIdSchema("post").openapi({
      description: "ID of the canonical post to merge into",
      example: "post_01jd3kp1c3e5g7j9m1p3r5t7w9",
    }),
  }),
  load: loadProjects,
  response: z.object({
    duplicate: summary.openapi({
      description: "The post that would be merged away",
    }),
    canonical: summary.openapi({
      description: "The post that would keep the merged votes and comments",
    }),
    mergedVoteCount: z.number().openapi({
      description:
        "Vote count of the canonical post after the merge, counting each voter of either thread once",
      example: 15,
    }),
    mergedCommentCount: z.number().openapi({
      description: "Sum of both posts' comment counts",
      example: 9,
    }),
  }),
  responseDescription: "Both posts and the counts after a merge",
  errors: {
    404: "Either post not found, deleted, a test-customer post, or on a board the caller cannot see",
  },
  handler: async ({ db, params: { postId }, query: { into }, loaded }) => {
    if (postId === into)
      throw new HTTPException(400, {
        message: "A post cannot merge into itself",
      });
    const rows = await db
      .select({
        id: posts.id,
        title: posts.title,
        voteCount: posts.voteCount,
        commentCount: posts.commentCount,
        boardId: boards.id,
        boardName: boards.name,
        canonicalPostId: posts.canonicalPostId,
      })
      .from(posts)
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .where(and(inArray(posts.id, [postId, into]), visiblePost(loaded)));
    const duplicate = rows.find((row) => row.id === postId);
    const canonical = rows.find((row) => row.id === into);
    if (!duplicate || !canonical) throw notFound();
    return {
      duplicate,
      canonical,
      mergedVoteCount: await uniqueVoters(db, into, postId),
      mergedCommentCount: duplicate.commentCount + canonical.commentCount,
    };
  },
});

/**
 * Links a duplicate to its canonical post in the caller's transaction. Both posts must be on
 * boards the caller sees (`projects` from loadProjects). Shared with merge-suggestion accept.
 */
export async function mergePosts(
  db: Db,
  actor: { principalId: TypeId<"principal"> },
  postId: PostId,
  canonicalPostId: PostId,
  projects: string[],
) {
  if (postId === canonicalPostId)
    throw new HTTPException(400, {
      message: "A post cannot merge into itself",
    });
  const rows = await lockPosts(
    db,
    [postId, canonicalPostId],
    visiblePost(projects),
  );
  const duplicate = rows.find((row) => row.id === postId);
  const canonical = rows.find((row) => row.id === canonicalPostId);
  if (!duplicate || !canonical) throw notFound();
  if (duplicate.canonicalPostId)
    throw conflict("This post is already merged. Unmerge it first.");
  if (canonical.canonicalPostId)
    throw conflict("Merge into the canonical post, not into a merged post");
  const [child] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.canonicalPostId, postId), isNull(posts.deletedAt)))
    .limit(1);
  if (child) throw conflict("A post with merged posts cannot itself be merged");
  await db
    .update(posts)
    .set({
      canonicalPostId,
      mergedAt: new Date(),
      mergedByPrincipalId: actor.principalId,
    })
    .where(eq(posts.id, postId));
  await reparentLegacyPostLinks(db, postId, canonicalPostId);
  await reparentWorkItemLinks(db, "post", postId, canonicalPostId);
  const voteCount = await recount(db, canonicalPostId, true);
  await db.insert(postActivity).values([
    {
      postId: canonicalPostId,
      principalId: actor.principalId,
      type: "post.merged_in",
      metadata: {
        duplicatePostId: postId,
        duplicatePostTitle: duplicate.title,
        duplicateVoteCount: duplicate.voteCount,
      },
    },
    {
      postId,
      principalId: actor.principalId,
      type: "post.merged_away",
      metadata: { canonicalPostId, canonicalPostTitle: canonical.title },
    },
  ]);
  return {
    canonicalPost: { id: canonicalPostId, voteCount },
    duplicatePost: { id: postId },
  };
}

/** Clears the merge links of `pairs` and records the activity on both sides. The callers recount. */
async function unlink(
  db: Db,
  actor: { principalId: TypeId<"principal"> },
  pairs: { id: PostId; canonicalPostId: PostId }[],
  titles: Map<PostId, string>,
) {
  await db
    .update(posts)
    .set({
      canonicalPostId: null,
      mergedAt: null,
      mergedByPrincipalId: null,
      mergeCheckedAt: null,
    })
    .where(
      inArray(
        posts.id,
        pairs.map((pair) => pair.id),
      ),
    );
  for (const { id, canonicalPostId } of pairs) {
    await restoreReparentedLinks(db, "post", id, canonicalPostId);
  }
  await db.insert(postActivity).values(
    pairs.flatMap(({ id, canonicalPostId }) => [
      {
        postId: id,
        principalId: actor.principalId,
        type: "post.unmerged",
        metadata: {
          otherPostId: canonicalPostId,
          otherPostTitle: titles.get(canonicalPostId),
        },
      },
      {
        postId: canonicalPostId,
        principalId: actor.principalId,
        type: "post.unmerged",
        metadata: { otherPostId: id, otherPostTitle: titles.get(id) },
      },
    ]),
  );
}

/**
 * A board delete (boards.ts): unmerges every live post that is merged into a post on the board, a
 * deleted post included, in the delete's transaction, so those posts can be voted on and merged
 * again. Locks the posts in ID order, recounts both sides and records the activity, as an unmerge
 * does. Returns the pairs whose merged post is on a board that the caller can see (`projects`): the
 * response and the outbox name no other post.
 *
 * ponytail: one event per unmerged post, unbounded; page the unmerge if a board ever carries
 * thousands of merged posts.
 */
export async function unmergeFromBoard(
  db: Db,
  actor: { principalId: TypeId<"principal"> },
  boardId: BoardId,
  projects: string[],
) {
  const merged = async () =>
    (
      await db
        .select({
          id: posts.id,
          canonicalPostId: posts.canonicalPostId,
          visible: visibleBoard(posts.boardId, projects).mapWith(Boolean),
        })
        .from(posts)
        .where(
          and(
            isNull(posts.deletedAt),
            inArray(
              posts.canonicalPostId,
              db
                .select({ id: posts.id })
                .from(posts)
                .where(eq(posts.boardId, boardId)),
            ),
          ),
        )
    ).map((row) => ({ ...row, canonicalPostId: row.canonicalPostId! }));
  const found = await merged();
  if (!found.length) return [];
  const ids = [
    ...new Set(found.flatMap((row) => [row.id, row.canonicalPostId])),
  ];
  const locked = await lockPosts(db, ids, isNotNull(posts.id));
  const titles = new Map(locked.map((row) => [row.id, row.title]));
  // A concurrent unmerge or merge may have changed a pair before the lock: read the pairs again.
  const pairs = (await merged()).filter(
    (row) => titles.has(row.id) && titles.has(row.canonicalPostId),
  );
  if (!pairs.length) return [];
  await unlink(db, actor, pairs, titles);
  for (const id of new Set(
    pairs.flatMap((row) => [row.id, row.canonicalPostId]),
  ))
    await recount(db, id);
  return pairs
    .filter((row) => row.visible)
    .map((row) => ({ postId: row.id, canonicalPostId: row.canonicalPostId }));
}

const mergePost = defineQuillsRoute({
  method: "post",
  path: "/posts/{postId}/merge",
  operationId: "mergeQuillsPost",
  summary: "Merge this post into a canonical post",
  description:
    "Links the path post (the duplicate) to `canonicalPostId`. Votes and comments stay on the duplicate and count on the canonical post, which is recounted with each voter counted once. Runs in one transaction: the link, both counts, `post.merged_in` and `post.merged_away` activity entries and a `post.merged` event. Both posts must be visible to the caller: not deleted, not test-customer posts, on boards the caller can see. A post cannot merge into itself (400). Requires the `quills:update` permission. Sends no mail or notification.",
  action: "update",
  params,
  body: z.object({
    canonicalPostId: flexibleToTypeIdSchema("post").openapi({
      description:
        "ID of the canonical post to merge into; it must not itself be merged",
      example: "post_01jd3kp1c3e5g7j9m1p3r5t7w9",
    }),
  }),
  load: loadProjects,
  response: z.object({
    canonicalPost: z
      .object({
        id: z.string().openapi({
          description: "ID of the canonical post",
          example: "post_01jd3kp1c3e5g7j9m1p3r5t7w9",
        }),
        voteCount: z.number().openapi({
          description: "The canonical post's vote count after the merge",
          example: 15,
        }),
      })
      .openapi({ description: "The post that the duplicate now counts on" }),
    duplicatePost: z
      .object({
        id: z.string().openapi({
          description: "ID of the merged post",
          example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
        }),
      })
      .openapi({ description: "The post that was merged" }),
  }),
  responseDescription: "The canonical post's new vote count",
  errors: {
    404: "Either post not found, deleted, a test-customer post, or on a board the caller cannot see",
    409: "The duplicate is already merged, the target is itself a merged post, or the duplicate has posts merged into it",
  },
  event: ({ params, body }) => ({
    type: "post.merged",
    entityType: "post",
    entityId: params.postId,
    payload: { canonicalPostId: body.canonicalPostId },
  }),
  handler: ({ db, actor, params: { postId }, body, loaded }) =>
    mergePosts(db, actor, postId, body.canonicalPostId, loaded),
});

const unmergePost = defineQuillsRoute({
  method: "post",
  path: "/posts/{postId}/unmerge",
  operationId: "unmergeQuillsPost",
  summary: "Make a merged post independent again",
  description:
    "Removes the merge link of the path post, so its votes and comments count on it again. Both posts are recounted. Runs in one transaction: the link, both counts, a `post.unmerged` activity entry on each post and a `post.unmerged` event. The merged post must be visible to the caller; the canonical post may be deleted but must be on a board the caller can see. Requires the `quills:update` permission. Sends no mail or notification.",
  action: "update",
  params,
  load: loadProjects,
  response: z.object({
    post: z
      .object({
        id: z.string().openapi({
          description: "ID of the post that is independent again",
          example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
        }),
      })
      .openapi({ description: "The unmerged post" }),
    canonicalPost: z
      .object({
        id: z.string().openapi({
          description: "ID of the post it was merged into",
          example: "post_01jd3kp1c3e5g7j9m1p3r5t7w9",
        }),
        voteCount: z.number().openapi({
          description: "That post's vote count after the unmerge",
          example: 12,
        }),
      })
      .openapi({ description: "The post it was merged into" }),
  }),
  responseDescription: "The canonical post's new vote count",
  errors: {
    404: "Post not found, deleted, a test-customer post, or on a board the caller cannot see, or its canonical post is on such a board",
    409: "The post is not merged, or its merge changed during the request",
  },
  event: ({ params }, result) => ({
    type: "post.unmerged",
    entityType: "post",
    entityId: params.postId,
    payload: { canonicalPostId: result.canonicalPost.id },
  }),
  handler: async ({ db, actor, params: { postId }, loaded }) => {
    const [merged] = await db
      .select({ canonicalPostId: posts.canonicalPostId })
      .from(posts)
      .where(and(eq(posts.id, postId), visiblePost(loaded)));
    if (!merged) throw notFound();
    const canonicalPostId = merged.canonicalPostId;
    if (!canonicalPostId) throw conflict("This post is not merged");
    // The canonical post may since be deleted; it must still be on a live board the caller can see.
    const rows = await lockPosts(
      db,
      [postId, canonicalPostId],
      onVisibleBoard(loaded),
    );
    const post = rows.find((row) => row.id === postId);
    const canonical = rows.find((row) => row.id === canonicalPostId);
    if (!post || !canonical) throw notFound();
    if (post.canonicalPostId !== canonicalPostId)
      throw conflict("The post changed; reload it and try again");
    await unlink(
      db,
      actor,
      [{ id: postId, canonicalPostId }],
      new Map([
        [postId, post.title],
        [canonicalPostId, canonical.title],
      ]),
    );
    const voteCount = await recount(db, canonicalPostId);
    await recount(db, postId);
    return {
      post: { id: postId },
      canonicalPost: { id: canonicalPostId, voteCount },
    };
  },
});

const listMerged = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/merged",
  operationId: "listQuillsMergedPosts",
  summary: "List the posts merged into a post",
  description:
    "Lists the posts merged into this post that the caller may see (not deleted, not test-customer posts, on boards the caller can see), oldest merge first, with offset paging. Requires the `quills:read` permission.",
  action: "read",
  params,
  query: z.object(pageQuery),
  load: loadProjects,
  response: z.object({
    posts: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "ID of the merged post",
            example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
          }),
          title: z.string().openapi({
            description: "Title of the merged post",
            example: "CSV export for reports",
          }),
          voteCount: z.number().openapi({
            description:
              "Number of votes stored on the merged post itself, without test customers",
            example: 3,
          }),
          authorName: z.string().nullable().openapi({
            description:
              "Display name of the author; null when the author has none",
            example: "Ada Park",
          }),
          createdAt: responseTimestamp.openapi({
            description: "When the merged post was created",
            example: "2026-11-02T10:20:00.000Z",
          }),
          mergedAt: nullableResponseTimestamp.openapi({
            description: "When the post was merged; null when not recorded",
            example: "2026-11-21T16:45:00.000Z",
          }),
        }),
      )
      .openapi({
        description: "Merged posts of this page, oldest merge first",
      }),
    nextOffset: z.number().nullable().openapi({
      description: "Offset of the next page; null when this is the last page",
      example: 50,
    }),
  }),
  responseDescription: "One page of merged posts",
  errors: {
    404: "Post not found, deleted, a test-customer post, or on a board the caller cannot see",
  },
  handler: async ({ db, params: { postId }, query, loaded }) => {
    const [canonical] = await db
      .select({ id: posts.id })
      .from(posts)
      .where(and(eq(posts.id, postId), visiblePost(loaded)));
    if (!canonical) throw notFound();
    const rows = await db
      .select({
        id: posts.id,
        title: posts.title,
        voteCount: db.$count(
          postVotes,
          and(eq(postVotes.postId, posts.id), notTest(postVotes.principalId)),
        ),
        authorName: principal.displayName,
        createdAt: posts.createdAt,
        mergedAt: posts.mergedAt,
      })
      .from(posts)
      .leftJoin(principal, eq(principal.id, posts.principalId))
      .where(and(eq(posts.canonicalPostId, postId), visiblePost(loaded)))
      .orderBy(asc(posts.mergedAt), asc(posts.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    const { items, nextOffset } = page(rows, query);
    return { posts: items, nextOffset };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...preview)
  .openapi(...mergePost)
  .openapi(...unmergePost)
  .openapi(...listMerged);
