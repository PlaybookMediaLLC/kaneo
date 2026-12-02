import {
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { PostId, TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import { conversations } from "../../database/quills/schema/conversation";
import { feedbackSignals } from "../../database/quills/schema/feedback-signals";
import { posts } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import { tickets } from "../../database/quills/schema/tickets";
import {
  defineQuillsRoute,
  type Database,
  type QuillsActor,
} from "../framework/define-route";
import { fieldValuesInput } from "./custom-fields";
import { insertPost } from "./posts";
import { page, pageQuery } from "./schemas";
import { addVote } from "./votes";
import { loadProjects, notFound, notTest, visiblePost } from "./visibility";

// Feedback autopilot (RFC 0003 feature 1): the review queue of the signals that
// jobs/handlers/signals.ts found in closed conversations and resolved tickets.
// `quills:read` sees every conversation and ticket of the workspace (support D2), so a signal is
// readable while its ticket is live and its customer is not a test customer. A matched or
// resulting post shows only when its board is visible to the caller.

const STATUSES = ["pending", "accepted", "dismissed"] as const;
const params = z.object({
  signalId: flexibleToTypeIdSchema("feedback_signal").openapi({
    description: "Feedback signal ID",
    example: "feedback_signal_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});
const statusNote =
  "`pending`: waiting for review. `accepted`: turned into a post or a vote. `dismissed`: rejected; it can be restored to pending.";
const conflict = (message: string) => new HTTPException(409, { message });

/** The source rule above, as one condition on `feedback_signals`. */
export const readable = and(
  notTest(feedbackSignals.principalId),
  or(
    isNull(feedbackSignals.ticketId),
    sql`exists (select 1 from ${tickets} where ${and(eq(tickets.id, feedbackSignals.ticketId), isNull(tickets.deletedAt))})`,
  ),
)!;

const postSummary = z.object({
  id: z.string().openapi({
    description: "Post ID",
    example: "post_03m8n0q4s6v9w1x3y5z7a9b2c4",
  }),
  title: z
    .string()
    .openapi({ description: "Post title", example: "Export to CSV" }),
  voteCount: z.number().openapi({
    description: "Number of votes on the post",
    example: 18,
  }),
  boardName: z.string().openapi({
    description: "Name of the post's board",
    example: "Feature requests",
  }),
  statusName: z.string().nullable().openapi({
    description: "Name of the post's status, or null when it has none",
    example: "Planned",
  }),
});
const signalSchema = z.object({
  id: z.string().openapi({
    description: "Feedback signal ID",
    example: "feedback_signal_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  status: z.enum(STATUSES).openapi({ description: statusNote }),
  source: z
    .object({
      type: z.enum(["conversation", "ticket"]).openapi({
        description:
          "`conversation`: found in a closed conversation. `ticket`: found in a resolved ticket.",
      }),
      id: z.string().openapi({
        description: "ID of the conversation or ticket",
        example: "ticket_02k7m9p3r5t8v0w2x4y6z8a1b3",
      }),
      /** The conversation subject or the ticket title. */
      title: z.string().nullable().openapi({
        description:
          "The conversation subject or the ticket title, or null when it has none",
        example: "Can I export my reports?",
      }),
      /** The ticket number. Null for a conversation. */
      number: z.number().nullable().openapi({
        description: "The ticket number. Null for a conversation.",
        example: 1042,
      }),
    })
    .openapi({ description: "Where the signal was found" }),
  customer: z
    .object({
      principalId: z.string().openapi({
        description: "Principal ID of the customer",
        example: "principal_04n9p1r5t7w0x2y4z6a8b0c3d5",
      }),
      displayName: z.string().nullable().openapi({
        description:
          "Display name of the customer. Null for an anonymous visitor or when none is known.",
        example: "Ada Park",
      }),
    })
    .openapi({ description: "The customer who made the request" }),
  excerpt: z.string().openapi({
    description:
      "The customer's words that the signal was found in; accepting it as a post makes this the post content",
    example:
      "It would really help if I could export the monthly report to CSV.",
  }),
  suggestedTitle: z.string().openapi({
    description: "Suggested title for a new post",
    example: "Export reports to CSV",
  }),
  matchedPost: postSummary.nullable().openapi({
    description:
      "An existing post that the request seems to match. Null when none matched or its board is not visible to the caller.",
  }),
  resultingPost: postSummary.nullable().openapi({
    description:
      "The post that the accepted signal created or voted on. Null before acceptance or when its board is not visible to the caller.",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the signal was found",
    example: "2026-11-18T14:32:05.000Z",
  }),
  decidedAt: nullableResponseTimestamp.openapi({
    description:
      "When the signal was accepted or dismissed, or null while it is pending",
    example: "2026-11-19T10:02:44.000Z",
  }),
});
const decision = z.object({
  id: z.string().openapi({
    description: "Feedback signal ID",
    example: "feedback_signal_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  status: z
    .enum(STATUSES)
    .openapi({ description: `The signal's new status. ${statusNote}` }),
  resultingPostId: z.string().nullable().openapi({
    description:
      "ID of the post that the signal created or voted on. Null unless the signal was accepted.",
    example: "post_03m8n0q4s6v9w1x3y5z7a9b2c4",
  }),
});

/** Post summaries by ID, only for posts that the caller can see. */
async function visiblePosts(db: Database, ids: PostId[], projects: string[]) {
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
        .where(and(inArray(posts.id, ids), visiblePost(projects)))
    : [];
  return new Map(rows.map((row) => [row.id, row]));
}

const list = defineQuillsRoute({
  method: "get",
  path: "/feedback-signals",
  operationId: "listQuillsFeedbackSignals",
  summary: "List the feedback signals",
  description:
    "Lists feature requests and bug reports that the autopilot found in closed conversations and resolved tickets, newest first. A signal of a deleted ticket or a test customer is left out. A matched or resulting post is null when its board is not visible to you. Uses offset paging. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    status: z
      .enum(STATUSES)
      .default("pending")
      .openapi({
        description: `Only signals in this status; defaults to \`pending\`. ${statusNote}`,
      }),
    source: z.enum(["conversation", "ticket"]).optional().openapi({
      description:
        "Only signals found in conversations, or only those found in tickets. Omit it for both.",
    }),
    ...pageQuery,
  }),
  load: loadProjects,
  response: z.object({
    items: z
      .array(signalSchema)
      .openapi({ description: "Signals on this page, newest first" }),
    nextOffset: z.number().nullable().openapi({
      description:
        "Offset to request the next page with, or null on the last page",
      example: 50,
    }),
  }),
  responseDescription: "One page of signals",
  handler: async ({ db, query, loaded }) => {
    const rows = await db
      .select({
        id: feedbackSignals.id,
        status: feedbackSignals.status,
        conversationId: feedbackSignals.conversationId,
        ticketId: feedbackSignals.ticketId,
        subject: conversations.subject,
        ticketTitle: tickets.title,
        ticketNumber: tickets.number,
        principalId: principal.id,
        principalType: principal.type,
        displayName: principal.displayName,
        excerpt: feedbackSignals.excerpt,
        suggestedTitle: feedbackSignals.suggestedTitle,
        matchedPostId: feedbackSignals.matchedPostId,
        resultingPostId: feedbackSignals.resultingPostId,
        createdAt: feedbackSignals.createdAt,
        decidedAt: feedbackSignals.decidedAt,
      })
      .from(feedbackSignals)
      .innerJoin(principal, eq(principal.id, feedbackSignals.principalId))
      .leftJoin(
        conversations,
        eq(conversations.id, feedbackSignals.conversationId),
      )
      .leftJoin(tickets, eq(tickets.id, feedbackSignals.ticketId))
      .where(
        and(
          eq(feedbackSignals.status, query.status),
          query.source === "conversation"
            ? isNotNull(feedbackSignals.conversationId)
            : query.source === "ticket"
              ? isNotNull(feedbackSignals.ticketId)
              : undefined,
          readable,
        ),
      )
      .orderBy(desc(feedbackSignals.createdAt), desc(feedbackSignals.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    const result = page(rows, query);
    const summaries = await visiblePosts(
      db,
      result.items.flatMap((row) =>
        [row.matchedPostId, row.resultingPostId].filter(
          (id): id is PostId => id !== null,
        ),
      ),
      loaded,
    );
    return {
      ...result,
      items: result.items.map((row) => ({
        id: row.id,
        status: row.status,
        source: row.conversationId
          ? {
              type: "conversation" as const,
              id: row.conversationId,
              title: row.subject,
              number: null,
            }
          : {
              type: "ticket" as const,
              id: row.ticketId!,
              title: row.ticketTitle,
              number: row.ticketNumber,
            },
        customer: {
          principalId: row.principalId,
          displayName:
            row.principalType === "anonymous" ? null : row.displayName,
        },
        excerpt: row.excerpt,
        suggestedTitle: row.suggestedTitle,
        matchedPost:
          (row.matchedPostId && summaries.get(row.matchedPostId)) || null,
        resultingPost:
          (row.resultingPostId && summaries.get(row.resultingPostId)) || null,
        createdAt: row.createdAt,
        decidedAt: row.decidedAt,
      })),
    };
  },
});

/** A readable signal, locked for a decision. 404 otherwise. */
async function lockSignal(db: Database, id: TypeId<"feedback_signal">) {
  const [row] = await db
    .select()
    .from(feedbackSignals)
    .where(and(eq(feedbackSignals.id, id), readable))
    .for("update");
  if (!row) throw notFound("Signal");
  return row;
}
async function pendingSignal(db: Database, id: TypeId<"feedback_signal">) {
  const row = await lockSignal(db, id);
  if (row.status !== "pending") throw conflict("This signal is not pending");
  return row;
}
async function accept(
  db: Database,
  actor: QuillsActor,
  id: TypeId<"feedback_signal">,
  postId: PostId,
) {
  await db
    .update(feedbackSignals)
    .set({
      status: "accepted",
      decidedAt: new Date(),
      decidedByPrincipalId: actor.principalId,
      resultingPostId: postId,
    })
    .where(eq(feedbackSignals.id, id));
  return { id, status: "accepted" as const, resultingPostId: postId };
}
const accepted = (id: string, postId: string, mode: "post" | "vote") => ({
  type: "signal.accepted" as const,
  entityType: "feedback_signal" as const,
  entityId: id,
  payload: { postId, mode },
});
/** Where a signal's request came from, for the post history and the audit log (#73). */
const sourceOf = (signal: { conversationId: string | null }) =>
  signal.conversationId ? ("conversation" as const) : ("ticket" as const);
type Behalf = { onBehalfOf: string; source: string };
const decisionErrors = {
  404: "Signal not found, its ticket deleted or its customer a test customer; or the board or post not found or not visible to the caller",
  409: "The signal is not pending",
};

const acceptAsPost = defineQuillsRoute({
  method: "post",
  path: "/feedback-signals/{signalId}/post",
  operationId: "acceptQuillsFeedbackSignalAsPost",
  summary: "Accept a signal as a new post",
  description:
    "Creates a post on a board that you can see, as createQuillsPost does: the customer is its author and first voter, you are the teammate who tracks it, and the excerpt is its content. The board's custom fields are checked as on createQuillsPost, so a required field needs a value. The post and the decision commit together. 409 when the signal is not pending. Records a `post.created` event that names the customer and the source, and a `signal.accepted` event. Requires the `quills:create` and `quills:update` permissions.",
  action: "create",
  // Acting for the signal's customer needs update too, as createQuillsPost does (#73).
  alsoRequires: ["update"],
  params,
  body: z.object({
    boardId: flexibleToTypeIdSchema("board").openapi({
      description: "ID of a board that the caller can see, for the new post",
      example: "board_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
    title: z.string().trim().min(1).max(200).openapi({
      description:
        "Title of the new post, often the signal's `suggestedTitle`. Leading and trailing spaces are removed.",
      example: "Export reports to CSV",
    }),
    customFields: fieldValuesInput.optional(),
  }),
  load: loadProjects,
  response: decision,
  responseDescription: "The accepted signal and its new post",
  errors: {
    ...decisionErrors,
    400: "A custom field value is missing, unknown or of the wrong type",
  },
  event: ({ body }, result, raw) => [
    {
      type: "post.created",
      entityType: "post",
      entityId: result.resultingPostId!,
      payload: {
        boardId: body.boardId,
        onBehalfOf: (raw as Behalf).onBehalfOf,
        source: (raw as Behalf).source,
      },
    },
    accepted(result.id, result.resultingPostId!, "post"),
  ],
  handler: async ({ db, actor, params, body, loaded }) => {
    const signal = await pendingSignal(db, params.signalId);
    const source = sourceOf(signal);
    const postId = await insertPost(db, actor, loaded, {
      boardId: body.boardId,
      title: body.title,
      content: signal.excerpt,
      tagIds: [],
      author: signal.principalId,
      source,
      customFields: body.customFields,
    });
    return {
      ...(await accept(db, actor, signal.id, postId)),
      onBehalfOf: signal.principalId,
      source,
    };
  },
});

const acceptAsVote = defineQuillsRoute({
  method: "post",
  path: "/feedback-signals/{signalId}/vote",
  operationId: "acceptQuillsFeedbackSignalAsVote",
  summary: "Accept a signal as a vote on a post",
  description:
    "Adds the customer's vote to a post that you can see, usually the matched post, as addQuillsPostProxyVote does: a merged post's vote counts on the post it was merged into, and a vote that exists already is kept (`voteAdded` false). The vote and the decision commit together. 409 when the signal is not pending. Records a `post.voted` event when the vote is new, and a `signal.accepted` event. Requires the `quills:create` and `quills:update` permissions.",
  action: "create",
  // Acting for the signal's customer needs update too, as addQuillsPostProxyVote does (#73).
  alsoRequires: ["update"],
  params,
  body: z.object({
    postId: flexibleToTypeIdSchema("post").openapi({
      description:
        "ID of a post that the caller can see, usually the signal's matched post",
      example: "post_03m8n0q4s6v9w1x3y5z7a9b2c4",
    }),
  }),
  load: loadProjects,
  response: decision.extend({
    voteAdded: z.boolean().openapi({
      description:
        "True when a new vote was added; false when the customer had already voted",
    }),
    voterPrincipalId: z.string().openapi({
      description: "Principal ID of the customer whose vote it is",
      example: "principal_04n9p1r5t7w0x2y4z6a8b0c3d5",
    }),
  }),
  responseDescription: "The accepted signal and the post that holds the vote",
  errors: decisionErrors,
  event: (_input, result, raw) => [
    ...(result.voteAdded
      ? [
          {
            type: "post.voted" as const,
            entityType: "post" as const,
            entityId: result.resultingPostId!,
            payload: {
              principalId: result.voterPrincipalId,
              source: (raw as Behalf).source,
            },
          },
        ]
      : []),
    accepted(result.id, result.resultingPostId!, "vote"),
  ],
  handler: async ({ db, actor, params, body, loaded }) => {
    const signal = await pendingSignal(db, params.signalId);
    const source = sourceOf(signal);
    const vote = await addVote(
      db,
      body.postId,
      loaded,
      signal.principalId,
      actor,
      source,
      signal.id,
    );
    return {
      source,
      ...(await accept(db, actor, signal.id, vote.postId)),
      voteAdded: vote.changed,
      voterPrincipalId: signal.principalId,
    };
  },
});

const review = (to: "dismissed" | "pending") =>
  defineQuillsRoute({
    method: "post",
    path:
      to === "dismissed"
        ? "/feedback-signals/{signalId}/dismiss"
        : "/feedback-signals/{signalId}/restore",
    operationId:
      to === "dismissed"
        ? "dismissQuillsFeedbackSignal"
        : "restoreQuillsFeedbackSignal",
    summary:
      to === "dismissed"
        ? "Dismiss a feedback signal"
        : "Restore a dismissed feedback signal",
    description:
      to === "dismissed"
        ? "Dismisses a pending signal, recording who decided and when. 409 for a signal that is not pending. Records a `signal.dismissed` event. Requires the `quills:update` permission."
        : "Puts a dismissed signal back in the pending queue and clears its decision time and decider. 409 for a signal that is not dismissed. Records a `signal.restored` event. Requires the `quills:update` permission.",
    action: "update",
    params,
    response: decision,
    responseDescription: "The signal's new status",
    errors: {
      404: "Signal not found, its ticket deleted or its customer a test customer",
      409:
        to === "dismissed"
          ? "The signal is not pending"
          : "The signal is not dismissed",
    },
    event: (_input, result) => ({
      type: to === "dismissed" ? "signal.dismissed" : "signal.restored",
      entityType: "feedback_signal",
      entityId: result.id,
    }),
    handler: async ({ db, actor, params }) => {
      const signal = await lockSignal(db, params.signalId);
      if (signal.status !== (to === "dismissed" ? "pending" : "dismissed"))
        throw conflict(
          to === "dismissed"
            ? "This signal is not pending"
            : "This signal is not dismissed",
        );
      const dismissed = to === "dismissed";
      await db
        .update(feedbackSignals)
        .set({
          status: to,
          decidedAt: dismissed ? new Date() : null,
          decidedByPrincipalId: dismissed ? actor.principalId : null,
        })
        .where(eq(feedbackSignals.id, signal.id));
      return { id: signal.id, status: to, resultingPostId: null };
    },
  });

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...list)
  .openapi(...acceptAsPost)
  .openapi(...acceptAsVote)
  .openapi(...review("dismissed"))
  .openapi(...review("pending"));
