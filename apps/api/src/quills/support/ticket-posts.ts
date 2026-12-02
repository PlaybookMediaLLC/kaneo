import { and, eq, isNull, ne } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { ticketPosts } from "../../database/quills/schema/releases";
import { tickets } from "../../database/quills/schema/tickets";
import { defineQuillsRoute } from "../framework/define-route";
import { insertPost } from "../feedback/posts";
import { addVote } from "../feedback/votes";
import { loadProjects } from "../feedback/visibility";

// Ticket to feedback (#73): a teammate records the ticket requester's request as a new post, or as
// the requester's vote on a post. The requester comes from the stored ticket, never from the request.

const createPost = defineQuillsRoute({
  method: "post",
  path: "/tickets/{ticketId}/posts",
  operationId: "createQuillsPostFromTicket",
  summary: "Record a ticket's request as feedback",
  description:
    "Records the ticket requester's request as feedback: creates a post authored by the requester on a board the caller can see, or, with `asUpvoteOfPostId`, adds the requester's vote to an existing visible post. The requester comes from the stored ticket and must be a real customer (not a teammate, service or test customer). As for every request recorded for a customer: the requester is the author and first voter and is subscribed as the author, a vote doesn't subscribe, a person has one vote per post, and the post history and the audit log record the caller, the requester and the source `ticket`. The ticket is linked to the post; repeating the call doesn't duplicate the link or the vote. Requires the `create` and `update` permissions. Records a `post.created` or `post.voted` event when something changed.",
  action: "create",
  // Acting for a customer needs update too, as createQuillsPost and addQuillsPostProxyVote do.
  alsoRequires: ["update"],
  params: z.object({
    ticketId: flexibleToTypeIdSchema("ticket").openapi({
      description:
        "Ticket whose requester the feedback is recorded for. Accepts the TypeID or its UUID.",
      example: "ticket_01m8rxs1h9fk3s7qpjpm85d8v4",
    }),
  }),
  body: z
    .object({
      boardId: flexibleToTypeIdSchema("board").optional().openapi({
        description:
          "Board for a new post (TypeID or UUID). Required with `title` unless `asUpvoteOfPostId` is sent.",
        example: "board_01m8ry2xt9fzv9y3wgy5bg3zn6",
      }),
      title: z.string().trim().min(1).max(200).optional().openapi({
        description:
          "Title of the new post, 1 to 200 characters after trimming. Required with `boardId` unless `asUpvoteOfPostId` is sent.",
        example: "Export invoices as CSV",
      }),
      content: z.string().trim().max(10000).default("").openapi({
        description:
          "Body of the new post, up to 10000 characters. Defaults to empty. Ignored with `asUpvoteOfPostId`.",
        example:
          "Our finance team needs a CSV export of every invoice each month.",
      }),
      asUpvoteOfPostId: flexibleToTypeIdSchema("post").optional().openapi({
        description:
          "Existing post to add the requester's vote to instead of creating a post (TypeID or UUID). Takes precedence over `boardId` and `title`.",
        example: "post_01m8ry2xt9fzv9y3wgy5bg3zn6",
      }),
    })
    .refine((b) => b.asUpvoteOfPostId || (b.boardId && b.title), {
      message: "Provide boardId and title, or asUpvoteOfPostId",
    }),
  response: z.object({
    postId: z.string().openapi({
      description: "ID of the post that holds the request (TypeID).",
      example: "post_01m8ry2xt9fzv9y3wgy5bg3zn6",
    }),
    created: z.boolean().openapi({
      description: "Whether a new post was created (false for a vote).",
      example: true,
    }),
    voted: z.boolean().openapi({
      description:
        "Whether a vote was added to an existing post. False for a new post, or when the requester had already voted on it.",
      example: false,
    }),
  }),
  responseDescription: "The post that holds the request",
  errors: {
    404: "Ticket not found or deleted, or the board or post is missing or hidden from the caller",
    409: "The ticket has no customer requester",
  },
  event: ({ params, body }, result, raw) =>
    (result.created || result.voted) && {
      type: result.created ? "post.created" : "post.voted",
      entityType: "post",
      entityId: result.postId,
      payload: {
        ...(result.created && { boardId: body.boardId! }),
        ...(result.voted && {
          principalId: (raw as { onBehalfOf: string }).onBehalfOf,
        }),
        onBehalfOf: (raw as { onBehalfOf: string }).onBehalfOf,
        source: "ticket",
        ticketId: params.ticketId,
      },
    },
  load: loadProjects,
  handler: async ({ db, actor, params, body, loaded: projects }) => {
    // A live ticket whose requester is a real customer: not a teammate, a service or a test customer.
    const [customer] = await db
      .select({ id: principal.id })
      .from(tickets)
      .innerJoin(principal, eq(principal.id, tickets.requesterPrincipalId))
      .where(
        and(
          eq(tickets.id, params.ticketId),
          isNull(tickets.deletedAt),
          isNull(principal.kaneoUserId),
          isNull(principal.testOwnerPrincipalId),
          ne(principal.type, "service"),
        ),
      );
    if (!customer) {
      const [ticket] = await db
        .select({ id: tickets.id })
        .from(tickets)
        .where(and(eq(tickets.id, params.ticketId), isNull(tickets.deletedAt)));
      throw ticket
        ? new HTTPException(409, {
            message: "The ticket has no customer requester",
          })
        : new HTTPException(404, { message: "Ticket not found" });
    }
    if (body.asUpvoteOfPostId) {
      const vote = await addVote(
        db,
        body.asUpvoteOfPostId,
        projects,
        customer.id,
        actor,
        "ticket",
      );
      await db
        .insert(ticketPosts)
        .values({
          ticketId: params.ticketId,
          postId: vote.postId,
          createdByPrincipalId: actor.principalId,
        })
        .onConflictDoNothing();
      return {
        postId: vote.postId,
        created: false,
        voted: vote.changed,
        onBehalfOf: customer.id,
      };
    }
    const postId = await insertPost(db, actor, projects, {
      boardId: body.boardId!,
      title: body.title!,
      content: body.content,
      tagIds: [],
      author: customer.id,
      source: "ticket",
    });
    await db
      .insert(ticketPosts)
      .values({
        ticketId: params.ticketId,
        postId,
        createdByPrincipalId: actor.principalId,
      })
      .onConflictDoNothing();
    return { postId, created: true, voted: false, onBehalfOf: customer.id };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...createPost,
);
