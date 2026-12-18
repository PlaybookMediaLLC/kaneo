import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { assistantInvolvements } from "../../database/quills/schema/assistant";
import { conversations } from "../../database/quills/schema/conversation";
import { feedbackSignals } from "../../database/quills/schema/feedback-signals";
import { postComments, posts } from "../../database/quills/schema/posts";
import { surveyResponses, surveys } from "../../database/quills/schema/surveys";
import { tickets, ticketStatuses } from "../../database/quills/schema/tickets";
import { defineQuillsRoute } from "../framework/define-route";
import { conversationVisibilitySql } from "../support/visibility";
import { loadCustomer } from "./customer";

// Unified cross-channel customer timeline (#309): reads conversations, tickets, feedback posts,
// comments, feedback signals, survey responses, and AI turns in one chronological feed without duplicating data.

export const TIMELINE_KINDS = [
  "conversation",
  "ticket",
  "post",
  "comment",
  "signal",
  "survey",
  "ai_turn",
] as const;

const timelineItemSchema = z.object({
  kind: z.enum(TIMELINE_KINDS).openapi({
    description:
      "Kind of record. `conversation`: a support conversation the person started; `ticket`: a support ticket they requested; `post`: a feedback post they wrote; `comment`: a comment they wrote on a feedback post; `signal`: a feedback signal captured from them; `survey`: their answer to a survey; `ai_turn`: an AI assistant involvement on one of their conversations.",
    example: "conversation",
  }),
  id: z.string().openapi({
    description:
      "ID of the underlying record, a TypeID whose prefix matches `kind` (for example `conversation_`, `ticket_`, `post_`, `post_comment_`, `feedback_signal_`, `survey_response_`).",
    example: "conversation_01m8rz9gcafztr3vdf6ewdvd31",
  }),
  title: z.string().openapi({
    description:
      "Heading for the item. A conversation's subject (or `Conversation`); `#<number> <title>` for a ticket; a post's title; `Comment on <post title>` for a comment; a signal's suggested title (or `Feedback signal`); the survey question (or `Survey response`).",
    example: "Can't export invoices to CSV",
  }),
  preview: z.string().nullable().openapi({
    description:
      "Short text preview. A conversation's last message preview; the first 200 characters of a post, comment or signal excerpt; `Score <n>: <comment>` for a survey answer (comment cut to 180 characters). Null for a ticket, and when there's no text.",
    example: "Hi, the export button does nothing when I pick CSV.",
  }),
  channel: z.string().nullable().openapi({
    description:
      "Channel of the item. For a conversation, its channel (`messenger`, `email` or `github`); otherwise `ticket`, `feedback` (posts and comments), `signal` or `survey`.",
    example: "messenger",
  }),
  status: z.string().nullable().openapi({
    description:
      "Status of the item. For a conversation `open`, `snoozed` or `closed`; for a ticket, the name of its status; for a signal `pending`, `accepted` or `dismissed`. Null for posts, comments and survey answers, and for a ticket without a status.",
    example: "open",
  }),
  createdAt: responseTimestamp.openapi({
    description: "Time the record was created, in ISO 8601 UTC.",
    example: "2026-03-12T16:40:11.000Z",
  }),
  updatedAt: responseTimestamp.openapi({
    description:
      "Time of the item's latest activity, in ISO 8601 UTC, which orders the feed: a conversation's last message, a ticket's or post's last update, a comment's last edit, otherwise the creation time.",
    example: "2026-03-14T09:26:53.000Z",
  }),
});

const getTimeline = defineQuillsRoute({
  method: "get",
  path: "/users/{principalId}/timeline",
  operationId: "getQuillsUserTimeline",
  summary: "Get a contact's unified cross-channel history",
  description:
    "Returns one feed of a customer's or lead's conversations, tickets, feedback posts, comments, feedback signals and survey answers, newest activity first. Merged conversations and tickets, deleted tickets, deleted posts and deleted comments are left out. Takes up to `limit` items from each kind, then keeps the `limit` most recent overall; there is no paging. Requires the `read` permission.",
  action: "read",
  params: z.object({
    principalId: flexibleToTypeIdSchema("principal").openapi({
      description:
        "Principal ID of the customer or lead. Accepts the TypeID or its UUID.",
      example: "principal_01m8rz9gc9fztr3vaz4e3hnkwt",
    }),
  }),
  query: z.object({
    kind: z.enum(TIMELINE_KINDS).optional().openapi({
      description:
        "Only items of this kind: `conversation`, `ticket`, `post`, `comment`, `signal` or `survey`. Omit for every kind.",
      example: "ticket",
    }),
    limit: z.coerce.number().int().min(1).max(100).default(50).openapi({
      description:
        "Maximum number of items to return, from 1 to 100. Defaults to 50.",
      example: 50,
    }),
  }),
  response: z.object({
    items: z.array(timelineItemSchema).openapi({
      description: "Timeline items, newest `updatedAt` first.",
    }),
  }),
  responseDescription: "Chronological unified timeline items (newest first)",
  errors: {
    404: "Person not found: no customer or lead of this workspace has this principal ID",
  },
  handler: async ({ db, actor, params, query }) => {
    await loadCustomer(db, params.principalId);
    const want = (k: (typeof TIMELINE_KINDS)[number]) =>
      !query.kind || query.kind === k;
    const perSource = query.limit;

    const items: Array<{
      kind: (typeof TIMELINE_KINDS)[number];
      id: string;
      title: string;
      preview: string | null;
      channel: string | null;
      status: string | null;
      createdAt: Date;
      updatedAt: Date;
    }> = [];

    if (want("conversation")) {
      const rows = await db
        .select({
          id: conversations.id,
          subject: conversations.subject,
          preview: conversations.lastMessagePreview,
          channel: conversations.channel,
          status: conversations.status,
          createdAt: conversations.createdAt,
          updatedAt: conversations.lastMessageAt,
        })
        .from(conversations)
        .where(
          and(
            eq(conversations.visitorPrincipalId, params.principalId),
            isNull(conversations.mergedIntoConversationId),
            conversationVisibilitySql(actor.principalId),
          ),
        )
        .orderBy(desc(conversations.lastMessageAt))
        .limit(perSource);
      for (const r of rows) {
        items.push({
          kind: "conversation",
          id: r.id,
          title: r.subject || "Conversation",
          preview: r.preview,
          channel: r.channel,
          status: r.status,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        });
      }
    }

    if (want("ticket")) {
      const rows = await db
        .select({
          id: tickets.id,
          number: tickets.number,
          title: tickets.title,
          status: ticketStatuses.name,
          createdAt: tickets.createdAt,
          updatedAt: tickets.updatedAt,
        })
        .from(tickets)
        .leftJoin(ticketStatuses, eq(ticketStatuses.id, tickets.statusId))
        .where(
          and(
            eq(tickets.requesterPrincipalId, params.principalId),
            isNull(tickets.deletedAt),
            isNull(tickets.mergedIntoTicketId),
          ),
        )
        .orderBy(desc(tickets.updatedAt))
        .limit(perSource);
      for (const r of rows) {
        items.push({
          kind: "ticket",
          id: r.id,
          title: `#${r.number} ${r.title}`,
          preview: null,
          channel: "ticket",
          status: r.status ?? null,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        });
      }
    }

    if (want("post")) {
      const rows = await db
        .select({
          id: posts.id,
          title: posts.title,
          content: posts.content,
          createdAt: posts.createdAt,
          updatedAt: posts.updatedAt,
        })
        .from(posts)
        .where(
          and(
            eq(posts.principalId, params.principalId),
            isNull(posts.deletedAt),
          ),
        )
        .orderBy(desc(posts.updatedAt))
        .limit(perSource);
      for (const r of rows) {
        items.push({
          kind: "post",
          id: r.id,
          title: r.title,
          preview: r.content?.slice(0, 200) ?? null,
          channel: "feedback",
          status: null,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        });
      }
    }

    if (want("comment")) {
      const rows = await db
        .select({
          id: postComments.id,
          content: postComments.content,
          postTitle: posts.title,
          createdAt: postComments.createdAt,
          updatedAt: postComments.updatedAt,
        })
        .from(postComments)
        .innerJoin(posts, eq(posts.id, postComments.postId))
        .where(
          and(
            eq(postComments.principalId, params.principalId),
            isNull(postComments.deletedAt),
            isNull(posts.deletedAt),
          ),
        )
        .orderBy(
          desc(
            sql`coalesce(${postComments.updatedAt}, ${postComments.createdAt})`,
          ),
        )
        .limit(perSource);
      for (const r of rows) {
        items.push({
          kind: "comment",
          id: r.id,
          title: r.postTitle ? `Comment on ${r.postTitle}` : "Feedback comment",
          preview: r.content.slice(0, 200),
          channel: "feedback",
          status: null,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt ?? r.createdAt,
        });
      }
    }

    if (want("signal")) {
      const rows = await db
        .select({
          id: feedbackSignals.id,
          excerpt: feedbackSignals.excerpt,
          suggestedTitle: feedbackSignals.suggestedTitle,
          status: feedbackSignals.status,
          createdAt: feedbackSignals.createdAt,
        })
        .from(feedbackSignals)
        .where(eq(feedbackSignals.principalId, params.principalId))
        .orderBy(desc(feedbackSignals.createdAt))
        .limit(perSource);
      for (const r of rows) {
        items.push({
          kind: "signal",
          id: r.id,
          title: r.suggestedTitle || "Feedback signal",
          preview: r.excerpt.slice(0, 200),
          channel: "signal",
          status: r.status,
          createdAt: r.createdAt,
          updatedAt: r.createdAt,
        });
      }
    }

    if (want("survey")) {
      const rows = await db
        .select({
          id: surveyResponses.id,
          score: surveyResponses.score,
          comment: surveyResponses.comment,
          surveyQuestion: surveys.question,
          createdAt: surveyResponses.createdAt,
        })
        .from(surveyResponses)
        .leftJoin(surveys, eq(surveys.id, surveyResponses.surveyId))
        .where(eq(surveyResponses.principalId, params.principalId))
        .orderBy(desc(surveyResponses.createdAt))
        .limit(perSource);
      for (const r of rows) {
        items.push({
          kind: "survey",
          id: r.id,
          title: r.surveyQuestion ?? "Survey response",
          preview: r.comment
            ? `${r.score !== null ? `Score ${r.score}: ` : ""}${r.comment.slice(0, 180)}`
            : r.score !== null
              ? `Score ${r.score}`
              : null,
          channel: "survey",
          status: null,
          createdAt: r.createdAt,
          updatedAt: r.createdAt,
        });
      }
    }

    if (want("ai_turn")) {
      const rows = await db
        .select({
          id: assistantInvolvements.id,
          status: assistantInvolvements.status,
          handoffReason: assistantInvolvements.handoffReason,
          subject: conversations.subject,
          createdAt: assistantInvolvements.createdAt,
          updatedAt: assistantInvolvements.endedAt,
        })
        .from(assistantInvolvements)
        .innerJoin(
          conversations,
          eq(conversations.id, assistantInvolvements.conversationId),
        )
        .where(
          and(
            eq(conversations.visitorPrincipalId, params.principalId),
            isNull(conversations.mergedIntoConversationId),
            conversationVisibilitySql(actor.principalId),
          ),
        )
        .orderBy(desc(assistantInvolvements.createdAt))
        .limit(perSource);
      for (const r of rows) {
        items.push({
          kind: "ai_turn",
          id: r.id,
          title: r.subject ? `AI: ${r.subject}` : "AI assistant turn",
          preview: r.handoffReason
            ? `Handoff (${r.handoffReason})`
            : `Status: ${r.status}`,
          channel: "ai",
          status: r.status,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt ?? r.createdAt,
        });
      }
    }

    items.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    return { items: items.slice(0, query.limit) };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...getTimeline,
);
