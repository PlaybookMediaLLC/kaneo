import { and, count, desc, eq, inArray, or } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { PostId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import { mergeSuggestions } from "../../database/quills/schema/merge-suggestions";
import { posts } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { mergePosts } from "../feedback/merge";
import { page, pageQuery } from "../feedback/schemas";
import { loadProjects, visiblePost } from "../feedback/visibility";
import { uniqueConflict } from "../support/conversation-model";
import { requireEmbeddings } from "./provider";

// Merge suggestions: pairs of posts that a worker found similar (embeddings, then a model check).
// Every read and decision needs both posts on boards the teammate can see.

const STATUSES = ["pending", "accepted", "dismissed", "expired"] as const;
const params = z.object({
  suggestionId: flexibleToTypeIdSchema("post_merge_sug").openapi({
    description: "The merge suggestion's ID (TypeID or UUID)",
    example: "post_merge_sug_01m8rxfrbhfzr9r837k90wcggm",
  }),
});
const postParams = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description: "The feedback post's ID (TypeID or UUID)",
    example: "post_01m8rxfrbhfzr9r837k90wcggm",
  }),
});
const statusDescription =
  "pending: awaiting a decision. accepted: the posts were merged. dismissed: a teammate rejected the pair. expired: no longer actionable.";
const visibleIds = (db: Database, projects: string[]) =>
  db.select({ id: posts.id }).from(posts).where(visiblePost(projects));
export const bothVisible = (db: Database, projects: string[]) =>
  and(
    inArray(mergeSuggestions.sourcePostId, visibleIds(db, projects)),
    inArray(mergeSuggestions.targetPostId, visibleIds(db, projects)),
  );
const notFound = (what: string) =>
  new HTTPException(404, { message: `${what} not found` });

const postSummary = z.object({
  id: z.string().openapi({
    description: "The post's ID",
    example: "post_01m8rxfrbhfzr9r837k90wcggm",
  }),
  title: z.string().openapi({
    description: "The post's title",
    example: "Export boards to CSV",
  }),
  voteCount: z.number().openapi({
    description: "The post's vote count",
    example: 12,
  }),
  boardName: z.string().openapi({
    description: "Name of the board the post is on",
    example: "Feature requests",
  }),
  statusName: z.string().nullable().openapi({
    description: "Name of the post's status. Null when it has none.",
    example: "Under review",
  }),
});
const suggestionSchema = z.object({
  id: z.string().openapi({
    description: "The merge suggestion's ID",
    example: "post_merge_sug_01m8rxfrbhfzr9r837k90wcggm",
  }),
  status: z.enum(STATUSES).openapi({
    description: statusDescription,
    example: "pending",
  }),
  source: postSummary.openapi({
    description:
      "The post that accepting merges away (the duplicate). The worker picks the post with fewer votes.",
  }),
  target: postSummary.openapi({
    description: "The post that accepting keeps (the canonical post)",
  }),
  hybridScore: z.number().openapi({
    description:
      "Similarity of the two posts; higher is more similar. For pairs the worker found, the cosine similarity of their embeddings.",
    example: 0.91,
  }),
  llmConfidence: z.number().openapi({
    description:
      "The model's confidence, from 0 to 1, that the posts are duplicates. The worker suggests a pair only at 0.7 or more.",
    example: 0.86,
  }),
  llmReasoning: z.string().nullable().openapi({
    description:
      "The model's explanation of the verdict. Null when none was stored.",
    example: "Both posts ask for a CSV export of board data.",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the suggestion was created",
    example: "2026-11-30T14:05:00.000Z",
  }),
  resolvedAt: nullableResponseTimestamp.openapi({
    description:
      "When a teammate accepted or dismissed the suggestion. Null while pending or after a restore.",
    example: null,
  }),
});

async function summaries(db: Database, ids: PostId[]) {
  const rows = ids.length
    ? await db
        .select({
          id: posts.id,
          title: posts.title,
          voteCount: posts.voteCount,
          boardName: boards.name,
          statusName: postStatuses.name,
        })
        .from(posts)
        .innerJoin(boards, eq(boards.id, posts.boardId))
        .leftJoin(postStatuses, eq(postStatuses.id, posts.statusId))
        .where(inArray(posts.id, ids))
    : [];
  return new Map(rows.map((row) => [row.id, row]));
}

/** Pairs each suggestion with its two post summaries. A pair without both is left out. */
async function withPosts(
  db: Database,
  rows: (typeof mergeSuggestions.$inferSelect)[],
) {
  const byId = await summaries(
    db,
    rows.flatMap((row) => [row.sourcePostId, row.targetPostId]),
  );
  return rows.flatMap((row) => {
    const source = byId.get(row.sourcePostId);
    const target = byId.get(row.targetPostId);
    return source && target ? [{ ...row, source, target }] : [];
  });
}

const forPost = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/merge-suggestions",
  operationId: "getQuillsMergeSuggestionsForPost",
  summary: "List the pending merge suggestions of a post",
  description:
    "Lists pending merge suggestions that have the post as source or target, highest hybridScore first, up to 20. Only pairs whose two posts are visible to you. Requires the `read` permission.",
  action: "read",
  params: postParams,
  load: loadProjects,
  response: z.object({
    items: z.array(suggestionSchema).openapi({
      description:
        "Pending suggestions that include the post, highest hybridScore first, at most 20",
    }),
  }),
  responseDescription: "Pending suggestions, strongest first",
  errors: { 404: "No post with this ID that you can see" },
  handler: async ({ db, params, loaded }) => {
    const [post] = await db
      .select({ id: posts.id })
      .from(posts)
      .where(and(eq(posts.id, params.postId), visiblePost(loaded)));
    if (!post) throw notFound("Post");
    const rows = await db
      .select()
      .from(mergeSuggestions)
      .where(
        and(
          eq(mergeSuggestions.status, "pending"),
          or(
            eq(mergeSuggestions.sourcePostId, post.id),
            eq(mergeSuggestions.targetPostId, post.id),
          ),
          bothVisible(db, loaded),
        ),
      )
      .orderBy(desc(mergeSuggestions.hybridScore))
      .limit(20);
    return { items: await withPosts(db, rows) };
  },
});

const list = defineQuillsRoute({
  method: "get",
  path: "/merge-suggestions",
  operationId: "listQuillsMergeSuggestions",
  summary: "List the pending or dismissed merge suggestions",
  description:
    "Lists merge suggestions in one status, only those whose two posts are visible to you. Pending ones come highest hybridScore first, dismissed ones most recently dismissed first. Paginated with offset and limit. Requires the `read` permission.",
  action: "read",
  query: z.object({
    status: z.enum(["pending", "dismissed"]).default("pending").openapi({
      description: "Which suggestions to list. Default: pending.",
      example: "pending",
    }),
    ...pageQuery,
  }),
  load: loadProjects,
  response: z.object({
    items: z.array(suggestionSchema).openapi({
      description: "One page of suggestions in the requested status",
    }),
    nextOffset: z.number().nullable().openapi({
      description: "The offset of the next page. Null on the last page.",
      example: 50,
    }),
  }),
  responseDescription: "One page of suggestions",
  handler: async ({ db, query, loaded }) => {
    const rows = await db
      .select()
      .from(mergeSuggestions)
      .where(
        and(eq(mergeSuggestions.status, query.status), bothVisible(db, loaded)),
      )
      .orderBy(
        ...(query.status === "pending"
          ? [desc(mergeSuggestions.hybridScore)]
          : [desc(mergeSuggestions.resolvedAt)]),
        desc(mergeSuggestions.createdAt),
        desc(mergeSuggestions.id),
      )
      .offset(query.offset)
      .limit(query.limit + 1);
    const result = page(rows, query);
    return { ...result, items: await withPosts(db, result.items) };
  },
});

const summary = defineQuillsRoute({
  method: "get",
  path: "/merge-suggestions/summary",
  operationId: "fetchQuillsMergeSuggestionSummary",
  summary: "Count the pending merge suggestions",
  description:
    "Counts pending merge suggestions whose two posts are visible to you. Requires the `read` permission.",
  action: "read",
  load: loadProjects,
  response: z.object({
    count: z.number().openapi({
      description: "Number of pending suggestions",
      example: 3,
    }),
  }),
  responseDescription: "The pending count",
  handler: async ({ db, loaded }) => ({
    count: await db.$count(
      mergeSuggestions,
      and(eq(mergeSuggestions.status, "pending"), bothVisible(db, loaded)),
    ),
  }),
});

const counts = defineQuillsRoute({
  method: "get",
  path: "/merge-suggestions/counts",
  operationId: "fetchQuillsMergeSuggestionCountsForPosts",
  summary: "Count the pending merge suggestions of several posts",
  description:
    "Counts pending merge suggestions per post, with the post as source or target and only pairs whose two posts are visible to you. `postIds` is a comma-separated list of up to 100 post IDs; duplicates are counted once. Posts you cannot see count 0. Requires the `read` permission.",
  action: "read",
  query: z.object({
    postIds: z
      .string()
      .max(10000)
      .transform((value) => value.split(",").filter(Boolean))
      .pipe(z.array(flexibleToTypeIdSchema("post")).min(1).max(100))
      .openapi({
        description: "Comma-separated post IDs (TypeID or UUID)",
        example:
          "post_01m8rxfrbhfzr9r837k90wcggm,post_01m8rxfrbhfzr9r83a29m5ke14",
      }),
  }),
  load: loadProjects,
  response: z.object({
    items: z
      .array(
        z.object({
          postId: z.string().openapi({
            description: "A requested post's ID",
            example: "post_01m8rxfrbhfzr9r837k90wcggm",
          }),
          count: z.number().openapi({
            description: "Pending suggestions that include the post",
            example: 1,
          }),
        }),
      )
      .openapi({ description: "One entry per distinct requested post" }),
  }),
  responseDescription: "One count per requested post",
  handler: async ({ db, query, loaded }) => {
    const ids = [...new Set(query.postIds)] as PostId[];
    const pending = and(
      eq(mergeSuggestions.status, "pending"),
      bothVisible(db, loaded),
    );
    const n = new Map<string, number>();
    for (const side of [
      mergeSuggestions.sourcePostId,
      mergeSuggestions.targetPostId,
    ])
      for (const row of await db
        .select({ id: side, n: count() })
        .from(mergeSuggestions)
        .where(and(pending, inArray(side, ids)))
        .groupBy(side))
        n.set(row.id, (n.get(row.id) ?? 0) + row.n);
    return {
      items: ids.map((postId) => ({ postId, count: n.get(postId) ?? 0 })),
    };
  },
});

/** A suggestion whose two posts the caller sees, locked for a decision. */
async function decidable(
  db: Database,
  id: z.output<typeof params>["suggestionId"],
  projects: string[],
) {
  const [row] = await db
    .select()
    .from(mergeSuggestions)
    .where(and(eq(mergeSuggestions.id, id), bothVisible(db, projects)))
    .for("update");
  if (!row) throw notFound("Suggestion");
  return row;
}
const conflict = (message: string) => new HTTPException(409, { message });

const accept = defineQuillsRoute({
  method: "post",
  path: "/suggestions/{suggestionId}/accept",
  operationId: "acceptQuillsSuggestion",
  summary: "Accept a merge suggestion",
  description:
    "Merges the source post into the target post (or the reverse with `swapDirection`), as the post merge route does, marks the suggestion accepted and records a `post.merged` event. Both posts must be visible to you. Requires the `update` permission.",
  action: "update",
  params,
  body: z.object({
    swapDirection: z.boolean().openapi({
      description:
        "false: merge the source into the target. true: merge the target into the source.",
      example: false,
    }),
  }),
  load: loadProjects,
  response: z.object({
    id: z.string().openapi({
      description: "The accepted suggestion's ID",
      example: "post_merge_sug_01m8rxfrbhfzr9r837k90wcggm",
    }),
    duplicatePostId: z.string().openapi({
      description: "The post that was merged away",
      example: "post_01m8rxfrbhfzr9r837k90wcggm",
    }),
    canonicalPostId: z.string().openapi({
      description: "The post that was kept",
      example: "post_01m8rxfrbhfzr9r83a29m5ke14",
    }),
    canonicalVoteCount: z.number().openapi({
      description: "The kept post's vote count after the merge",
      example: 54,
    }),
  }),
  responseDescription: "The merge that the suggestion made",
  errors: {
    404: "No suggestion with this ID whose two posts you can see, or a post was not found",
    409: "The suggestion is not pending, or one of the posts is already merged",
  },
  event: (_input, result) => ({
    type: "post.merged",
    entityType: "post",
    entityId: result.duplicatePostId,
    payload: {
      canonicalPostId: result.canonicalPostId,
      suggestionId: result.id,
    },
  }),
  handler: async ({ db, actor, params, body, loaded }) => {
    const row = await decidable(db, params.suggestionId, loaded);
    if (row.status !== "pending")
      throw conflict("This suggestion is not pending");
    const [duplicate, canonical] = body.swapDirection
      ? [row.targetPostId, row.sourcePostId]
      : [row.sourcePostId, row.targetPostId];
    const merged = await mergePosts(db, actor, duplicate, canonical, loaded);
    await db
      .update(mergeSuggestions)
      .set({
        status: "accepted",
        resolvedAt: new Date(),
        resolvedByPrincipalId: actor.principalId,
        updatedAt: new Date(),
      })
      .where(eq(mergeSuggestions.id, row.id));
    return {
      id: row.id,
      duplicatePostId: duplicate,
      canonicalPostId: canonical,
      canonicalVoteCount: merged.canonicalPost.voteCount,
    };
  },
});

const decisionText = {
  dismissed: {
    summary: "Dismiss a merge suggestion",
    description:
      "Dismisses a pending merge suggestion. Both posts must be visible to you. Records a `merge_suggestion.dismissed` event. Requires the `update` permission.",
    conflict: "The suggestion is not pending",
  },
  pending: {
    summary: "Restore a dismissed merge suggestion",
    description:
      "Returns a dismissed merge suggestion to pending, only while no other pending suggestion pairs the same posts. Both posts must be visible to you. Records a `merge_suggestion.restored` event. Requires the `update` permission.",
    conflict:
      "The suggestion is not dismissed, or another pending suggestion pairs the same posts",
  },
};
/** Built per call: the status example is the decision's own status. */
const decisionResponse = (to: "dismissed" | "pending") =>
  z.object({
    id: z.string().openapi({
      description: "The suggestion's ID",
      example: "post_merge_sug_01m8rxfrbhfzr9r837k90wcggm",
    }),
    status: z.enum(STATUSES).openapi({
      description: statusDescription,
      example: to,
    }),
  });

const decision = (to: "dismissed" | "pending") =>
  defineQuillsRoute({
    method: "post",
    path:
      to === "dismissed"
        ? "/suggestions/{suggestionId}/dismiss"
        : "/suggestions/{suggestionId}/restore",
    operationId:
      to === "dismissed"
        ? "dismissQuillsSuggestion"
        : "restoreQuillsSuggestion",
    summary: decisionText[to].summary,
    description: decisionText[to].description,
    action: "update",
    params,
    load: loadProjects,
    response: decisionResponse(to),
    responseDescription: "The suggestion's new status",
    errors: {
      404: "No suggestion with this ID whose two posts you can see",
      409: decisionText[to].conflict,
    },
    event: ({ params }) => ({
      type:
        to === "dismissed"
          ? "merge_suggestion.dismissed"
          : "merge_suggestion.restored",
      entityType: "merge_suggestion",
      entityId: params.suggestionId,
    }),
    handler: async ({ db, actor, params, loaded }) => {
      const row = await decidable(db, params.suggestionId, loaded);
      if (row.status !== (to === "dismissed" ? "pending" : "dismissed"))
        throw conflict(
          to === "dismissed"
            ? "This suggestion is not pending"
            : "This suggestion is not dismissed",
        );
      const [updated] = await db
        .update(mergeSuggestions)
        .set({
          status: to,
          resolvedAt: to === "dismissed" ? new Date() : null,
          resolvedByPrincipalId: to === "dismissed" ? actor.principalId : null,
          updatedAt: new Date(),
        })
        .where(eq(mergeSuggestions.id, row.id))
        .returning({ id: mergeSuggestions.id, status: mergeSuggestions.status })
        .catch(uniqueConflict("Another pending suggestion pairs these posts"));
      return updated!;
    },
  });

const mergeCheck = defineQuillsRoute({
  method: "post",
  path: "/posts/{postId}/merge-check",
  operationId: "retryQuillsPostMergeCheck",
  summary: "Look for duplicates of a post again",
  description:
    "Requests a new duplicate check of a post. Records a `post.merge_check_requested` event; a worker then embeds the post when needed, asks the AI model about the three most similar posts and stores a pending suggestion for each likely duplicate. A pair that already has a suggestion, in any status, is not suggested again. AI usage is logged. Requires the `update` permission and a post that you can see.",
  action: "update",
  params: postParams,
  load: async (input) => {
    requireEmbeddings();
    return loadProjects(input);
  },
  response: z.object({
    postId: z.string().openapi({
      description: "The post's ID",
      example: "post_01m8rxfrbhfzr9r837k90wcggm",
    }),
    requested: z.boolean().openapi({
      description: "Always true: the check was requested",
      example: true,
    }),
  }),
  responseDescription: "The request was recorded",
  errors: {
    404: "No post with this ID that you can see",
    409: "The instance has no AI provider, or the provider has no embedding model",
  },
  event: ({ params }) => ({
    type: "post.merge_check_requested",
    entityType: "post",
    entityId: params.postId,
  }),
  handler: async ({ db, params, loaded }) => {
    const [post] = await db
      .update(posts)
      .set({ mergeCheckedAt: null })
      .where(and(eq(posts.id, params.postId), visiblePost(loaded)))
      .returning({ id: posts.id });
    if (!post) throw notFound("Post");
    return { postId: post.id, requested: true };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...forPost)
  .openapi(...list)
  .openapi(...summary)
  .openapi(...counts)
  .openapi(...accept)
  .openapi(...decision("dismissed"))
  .openapi(...decision("pending"))
  .openapi(...mergeCheck);
