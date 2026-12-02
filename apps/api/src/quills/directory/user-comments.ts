import { and, desc, eq, isNull, sql, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  postCommentReactions,
  postComments,
  posts,
} from "../../database/quills/schema/posts";
import { defineQuillsRoute } from "../framework/define-route";
import { loadProjects, notTest, visiblePost } from "../feedback/visibility";
import { loadCustomer } from "./customer";

/** The live comments of one person on posts that the caller can see. */
const visibleComments = (
  principalId: TypeId<"principal">,
  projects: string[],
): SQL =>
  and(
    eq(postComments.principalId, principalId),
    isNull(postComments.deletedAt),
    visiblePost(projects),
  )!;

const listUserComments = defineQuillsRoute({
  method: "get",
  path: "/users/{principalId}/comments",
  operationId: "listQuillsUserComments",
  summary: "List the comments of a customer, newest first",
  description:
    "Lists one page of a customer's or lead's comments on feedback posts, newest first, with cursor paging. Customers only. Leaves out deleted comments and comments on posts that the caller can't see: deleted posts, test-customer posts, and posts on deleted boards or on boards linked only to projects the caller can't open. `reactionCount` leaves out test customers. Requires the `read` permission.",
  action: "read",
  params: z.object({
    principalId: flexibleToTypeIdSchema("principal").openapi({
      description:
        "Principal ID of the customer or lead. Accepts the TypeID or its UUID.",
      example: "principal_01m8rz9gc9fztr3vaz4e3hnkwt",
    }),
  }),
  query: z.object({
    cursor: flexibleToTypeIdSchema("post_comment").optional().openapi({
      description:
        "ID of the last comment of the previous page (its `nextCursor`), as a TypeID or UUID. The page starts after it. Omit for the first page. A comment that isn't in this list answers 404.",
      example: "post_comment_01m8rz9gcafztr3vcq588czk5k",
    }),
    limit: pagingNumber(1, 100, 20).openapi({
      description:
        "Maximum number of comments to return, from 1 to 100. Defaults to 20.",
    }),
  }),
  response: z.object({
    items: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "ID of the comment.",
            example: "post_comment_01m8rz9gcafztr3vcq588czk5k",
          }),
          postId: z.string().openapi({
            description: "ID of the feedback post the comment is on.",
            example: "post_01m8rz9gcafztr3vcw9zenj74v",
          }),
          postTitle: z.string().openapi({
            description: "Title of the feedback post.",
            example: "Export invoices to CSV",
          }),
          content: z.string().openapi({
            description: "Text of the comment.",
            example: "We need this for our monthly close too.",
          }),
          reactionCount: z.number().openapi({
            description:
              "Number of reactions on the comment, test customers' reactions left out.",
            example: 4,
          }),
          createdAt: responseTimestamp.openapi({
            description: "Time the comment was written, in ISO 8601 UTC.",
            example: "2026-03-14T09:26:53.000Z",
          }),
        }),
      )
      .openapi({ description: "The comments on this page, newest first." }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Cursor for the next page: the ID of this page's last comment. Null on the last page.",
      example: "post_comment_01m8rz9gcafztr3vd7s17m2d3n",
    }),
    hasMore: z.boolean().openapi({
      description: "Whether more comments follow this page.",
      example: true,
    }),
  }),
  responseDescription: "One page of comments",
  errors: {
    404: "Person not found, or the cursor comment isn't in this person's visible comments",
  },
  load: loadProjects,
  handler: async ({ db, params, query, loaded: projects }) => {
    await loadCustomer(db, params.principalId);
    const where = visibleComments(params.principalId, projects);
    // A cursor is a comment of this list; any other one is 404, not a probe.
    if (query.cursor) {
      const [found] = await db
        .select({ id: postComments.id })
        .from(postComments)
        .innerJoin(posts, eq(posts.id, postComments.postId))
        .where(and(where, eq(postComments.id, query.cursor)))
        .limit(1);
      if (!found)
        throw new HTTPException(404, { message: "Comment not found" });
    }
    const rows = await db
      .select({
        id: postComments.id,
        postId: postComments.postId,
        postTitle: posts.title,
        content: postComments.content,
        reactionCount: sql<number>`(select count(*)::int from ${postCommentReactions} r where r.comment_id = ${postComments.id} and ${notTest(sql`r.principal_id`)})`,
        createdAt: postComments.createdAt,
      })
      .from(postComments)
      .innerJoin(posts, eq(posts.id, postComments.postId))
      .where(
        and(
          where,
          query.cursor &&
            sql`(${postComments.createdAt}, ${postComments.id}) < (select cursor_comment.created_at, cursor_comment.id from ${postComments} cursor_comment where cursor_comment.id = ${sql.param(query.cursor, postComments.id)})`,
        ),
      )
      .orderBy(desc(postComments.createdAt), desc(postComments.id))
      .limit(query.limit + 1);
    const hasMore = rows.length > query.limit;
    const items = rows
      .slice(0, query.limit)
      .map((row) => ({ ...row, reactionCount: Number(row.reactionCount) }));
    return { items, nextCursor: hasMore ? items.at(-1)!.id : null, hasMore };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...listUserComments,
);
