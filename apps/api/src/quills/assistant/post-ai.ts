import { and, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import { posts } from "../../database/quills/schema/posts";
import { postSentiment } from "../../database/quills/schema/sentiment";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  boardVisible,
  loadProjects,
  visiblePost,
} from "../feedback/visibility";
import { exactDistance } from "./engine/distance";
import { requireAi, requireEmbeddings } from "./provider";

// AI features of feedback posts. Similar posts read stored embeddings with pgvector and call no
// provider. Sentiment, tag backfill and embedding backfill are requests that a worker runs after commit.

const params = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description: "The feedback post's ID (TypeID or UUID)",
    example: "post_01m8rxfrbhfzr9r837k90wcggm",
  }),
});
const notFound = (what: string) =>
  new HTTPException(404, { message: `${what} not found` });
async function visible(db: Database, id: string, projects: string[]) {
  const [post] = await db
    .select({ id: posts.id, embedded: isNotNull(posts.embedding) })
    .from(posts)
    .where(and(eq(posts.id, id as never), visiblePost(projects)));
  if (!post) throw notFound("Post");
  return post;
}

const similar = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/similar",
  operationId: "listQuillsSimilarPosts",
  summary: "List the posts most similar to a post",
  description:
    "Lists the posts closest to a post by cosine similarity of stored embeddings, among posts visible to you; merged posts are left out. Calls no AI provider. `embedded` is false when the post has no embedding yet; request an embedding backfill to add it. Requires the `read` permission; a board linked to projects is visible only when you can open one of its projects.",
  action: "read",
  params,
  query: z.object({
    limit: z.coerce.number().int().min(1).max(20).default(5).openapi({
      description: "Maximum number of similar posts to return. Default: 5.",
      example: 5,
    }),
  }),
  load: loadProjects,
  response: z.object({
    embedded: z.boolean().openapi({
      description: "Whether the post has an embedding. False: items is empty.",
      example: true,
    }),
    items: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "The similar post's ID",
            example: "post_01m8rxfrbhfzr9r83a29m5ke14",
          }),
          title: z.string().openapi({
            description: "The similar post's title",
            example: "Export boards to CSV",
          }),
          boardName: z.string().openapi({
            description: "Name of the board the post is on",
            example: "Feature requests",
          }),
          voteCount: z.number().openapi({
            description: "The post's vote count",
            example: 42,
          }),
          score: z.number().openapi({
            description:
              "Cosine similarity to the given post, from -1 to 1; higher is more similar",
            example: 0.87,
          }),
        }),
      )
      .openapi({
        description:
          "The most similar visible posts, most similar first. Empty when embedded is false.",
      }),
  }),
  responseDescription: "Similar posts, most similar first",
  errors: { 404: "No post with this ID that you can see" },
  handler: async ({ db, params, query, loaded }) => {
    const post = await visible(db, params.postId, loaded);
    if (!post.embedded) return { embedded: false, items: [] };
    const target = sql`(SELECT embedding FROM quills.posts WHERE id = ${sql.param(params.postId, posts.id)})`;
    const distance = exactDistance(posts.embedding, target);
    const items = await db
      .select({
        id: posts.id,
        title: posts.title,
        boardName: boards.name,
        voteCount: posts.voteCount,
        score: sql<number>`(1 - ${distance})::float8`,
      })
      .from(posts)
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .where(
        and(
          ne(posts.id, params.postId),
          isNotNull(posts.embedding),
          isNull(posts.canonicalPostId),
          visiblePost(loaded),
        ),
      )
      .orderBy(distance)
      .limit(query.limit);
    return { embedded: true, items };
  },
});

const getSentiment = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/sentiment",
  operationId: "getQuillsPostSentiment",
  summary: "Get a post's sentiment",
  description:
    "Returns the stored AI sentiment of a post. The fields are null until a worker has analyzed the post; request an analysis first. Requires the `read` permission and a post that you can see.",
  action: "read",
  params,
  load: loadProjects,
  response: z.object({
    postId: z.string().openapi({
      description: "The post's ID",
      example: "post_01m8rxfrbhfzr9r837k90wcggm",
    }),
    sentiment: z.enum(["positive", "neutral", "negative"]).nullable().openapi({
      description: "The classified sentiment. Null until analyzed.",
      example: "negative",
    }),
    confidence: z.number().nullable().openapi({
      description:
        "The model's confidence in the sentiment, from 0 to 1. Null until analyzed.",
      example: 0.92,
    }),
    processedAt: nullableResponseTimestamp.openapi({
      description: "When the sentiment was last analyzed. Null until analyzed.",
      example: "2026-11-30T14:05:00.000Z",
    }),
  }),
  responseDescription: "The stored sentiment",
  errors: { 404: "No post with this ID that you can see" },
  handler: async ({ db, params, loaded }) => {
    await visible(db, params.postId, loaded);
    const [row] = await db
      .select({
        sentiment: postSentiment.sentiment,
        confidence: postSentiment.confidence,
        processedAt: postSentiment.processedAt,
      })
      .from(postSentiment)
      .where(eq(postSentiment.postId, params.postId));
    return {
      postId: params.postId,
      sentiment: row?.sentiment ?? null,
      confidence: row?.confidence ?? null,
      processedAt: row?.processedAt ?? null,
    };
  },
});

const requested = z.object({
  requested: z.literal(true).openapi({
    description: "Always true: the request was recorded for a worker",
    example: true,
  }),
});

const requestSentiment = defineQuillsRoute({
  method: "post",
  path: "/posts/{postId}/sentiment",
  operationId: "requestQuillsPostSentiment",
  summary: "Analyse a post's sentiment",
  description:
    "Requests an AI sentiment analysis of a post. Records a `post.sentiment_requested` event; a worker then classifies the post with the AI provider after commit, logs the AI usage and stores or replaces the result. Read it with the get route. Requires the `update` permission and a post that you can see.",
  action: "update",
  params,
  load: async (input) => {
    requireAi();
    return loadProjects(input);
  },
  response: requested,
  responseDescription: "The request was recorded",
  errors: {
    404: "No post with this ID that you can see",
    409: "The instance has no AI provider configured",
  },
  event: ({ params }) => ({
    type: "post.sentiment_requested",
    entityType: "post",
    entityId: params.postId,
  }),
  handler: async ({ db, params, loaded }) => {
    await visible(db, params.postId, loaded);
    return { requested: true as const };
  },
});

const requestTags = defineQuillsRoute({
  method: "post",
  path: "/posts/ai-tags/backfill",
  operationId: "requestQuillsPostTagBackfill",
  summary: "Tag untagged posts with AI",
  description:
    "Requests AI tagging of untagged posts. Records a `post.tags_backfill_requested` event; a worker then asks the model to pick existing tags for up to `limit` untagged posts (on one board, or on any board without project links) and records `post.tags_changed` for each. The worker runs only while the requester still holds the `update` permission. Requires the `update` permission.",
  action: "update",
  body: z.object({
    boardId: flexibleToTypeIdSchema("board").optional().openapi({
      description:
        "Only tag posts on this board (TypeID or UUID). Omit to tag posts on boards without project links.",
      example: "board_01m8rxfrbhfzr9r83a29m5ke14",
    }),
    limit: z.number().int().min(1).max(30).openapi({
      description: "Maximum number of untagged posts to tag",
      example: 20,
    }),
  }),
  load: async (input) => {
    requireAi();
    return loadProjects(input);
  },
  response: requested,
  responseDescription: "The request was recorded",
  errors: {
    404: "No board with this ID that you can see",
    409: "The instance has no AI provider configured",
  },
  event: ({ body, workspaceId }) => ({
    type: "post.tags_backfill_requested",
    entityType: "workspace",
    entityId: workspaceId,
    payload: {
      limit: String(body.limit),
      ...(body.boardId && { boardId: body.boardId }),
    },
  }),
  handler: async ({ db, body, loaded }) => {
    if (body.boardId) {
      const [board] = await db
        .select({ id: boards.id })
        .from(boards)
        .where(and(eq(boards.id, body.boardId), boardVisible(loaded)));
      if (!board) throw notFound("Board");
    }
    return { requested: true as const };
  },
});

const requestEmbeddings = defineQuillsRoute({
  method: "post",
  path: "/assistant/embeddings/backfill",
  operationId: "requestQuillsEmbeddingBackfill",
  summary:
    "Embed the posts, help-center articles, snippets and documents that have no embedding",
  description:
    "Requests embeddings for content that has none. Records an `assistant.embeddings_requested` event; a worker then embeds up to 32 each of posts, help-center articles, assistant snippets and assistant documents per request, and logs the AI usage. Send more requests for more rows. Similar posts, merge checks and semantic search use the embeddings. Requires the `manage_settings` permission.",
  action: "manage_settings",
  load: async () => {
    requireEmbeddings();
  },
  response: requested,
  responseDescription: "The request was recorded",
  errors: {
    409: "The instance has no AI provider, or the provider has no embedding model",
  },
  event: ({ workspaceId }) => ({
    type: "assistant.embeddings_requested",
    entityType: "workspace",
    entityId: workspaceId,
  }),
  handler: async () => ({ requested: true as const }),
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...similar)
  .openapi(...getSentiment)
  .openapi(...requestSentiment)
  .openapi(...requestTags)
  .openapi(...requestEmbeddings);
