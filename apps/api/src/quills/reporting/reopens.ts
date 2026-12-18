import { and, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { tickets } from "../../database/quills/schema/tickets";
import { defineQuillsRoute } from "../framework/define-route";
import { realConversation } from "../support/conversation-model";
import { resolveAllowedTeamIds } from "../support/team-scope";
import { testRequester } from "../support/ticket-list";

const resolvedCountDescription =
  "Items created in the window that were resolved at least once: resolved now, or reopened after a resolution";
const reopenRateDescription =
  "`reopenedCount` as a percentage of `resolvedCount`, rounded to one decimal place. 0 when nothing was resolved.";

const reopenReportSchema = z.object({
  days: z.number().int().openapi({
    description: "Length of the window in days, as requested",
    example: 30,
  }),
  conversations: z
    .object({
      resolvedCount: z.number().int().openapi({
        description: resolvedCountDescription,
        example: 120,
      }),
      reopenedCount: z.number().int().openapi({
        description:
          "Conversations created in the window that were reopened at least once",
        example: 9,
      }),
      reopenRatePercent: z.number().openapi({
        description: reopenRateDescription,
        example: 7.5,
      }),
      topReopened: z
        .array(
          z.object({
            id: z.string().openapi({
              description: "Conversation ID",
              example: "conversation_01jd3k8m2q5r7t9v1w3x5y7z9a",
            }),
            subject: z.string().nullable().openapi({
              description: "Conversation subject. Null when it has none.",
              example: "Invoice shows the wrong plan",
            }),
            reopenedCount: z.number().int().openapi({
              description: "Times the conversation was reopened",
              example: 3,
            }),
            updatedAt: responseTimestamp.nullable().openapi({
              description:
                "When the conversation last changed, in ISO 8601 UTC",
              example: "2026-11-19T16:20:00.000Z",
            }),
          }),
        )
        .openapi({
          description:
            "Up to 10 reopened conversations, most reopens first, then most recently updated",
        }),
    })
    .openapi({
      description:
        "Conversations created in the window. Conversations ended as spam and those with test customers are left out.",
    }),
  tickets: z
    .object({
      resolvedCount: z.number().int().openapi({
        description: resolvedCountDescription,
        example: 64,
      }),
      reopenedCount: z.number().int().openapi({
        description:
          "Tickets created in the window that were reopened at least once",
        example: 5,
      }),
      reopenRatePercent: z.number().openapi({
        description: reopenRateDescription,
        example: 7.8,
      }),
      topReopened: z
        .array(
          z.object({
            id: z.string().openapi({
              description: "Ticket ID",
              example: "ticket_01jd3k8m2q5r7t9v1w3x5y7z9b",
            }),
            number: z.number().openapi({
              description: "Ticket number shown to teammates and customers",
              example: 1042,
            }),
            title: z.string().openapi({
              description: "Ticket title",
              example: "Webhook deliveries failing",
            }),
            reopenedCount: z.number().int().openapi({
              description: "Times the ticket was reopened",
              example: 2,
            }),
            updatedAt: responseTimestamp.openapi({
              description: "When the ticket last changed, in ISO 8601 UTC",
              example: "2026-11-19T16:20:00.000Z",
            }),
          }),
        )
        .openapi({
          description:
            "Up to 10 reopened tickets, most reopens first, then most recently updated",
        }),
    })
    .openapi({
      description:
        "Tickets created in the window. Deleted tickets and tickets from test customers are left out.",
    }),
});

const getReopenReport = defineQuillsRoute({
  method: "get",
  path: "/reporting/support/reopens",
  operationId: "getQuillsReopenReport",
  summary: "Get ticket and conversation reopen rates",
  description:
    "Returns how often resolved conversations and tickets were reopened, for those created in the last `days` days (a rolling window ending now), with the most reopened items. Requires the `quills:read` permission. A caller without `quills:update` who belongs to one or more teams sees only conversations and tickets assigned to those teams; other callers see the whole workspace.",
  action: "read",
  callerActions: true,
  query: z.object({
    days: z.coerce.number().int().min(1).max(365).default(30).openapi({
      description:
        "Window length in days, counted back from now. Only items created in the window count.",
      example: 30,
    }),
  }),
  response: reopenReportSchema,
  responseDescription: "Reopen metrics over the requested window",
  handler: async ({ db, workspaceId, actor, actions, query }) => {
    const allowedTeamIds = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const convTeamFilter =
      allowedTeamIds === null
        ? undefined
        : allowedTeamIds.length === 0
          ? sql`false`
          : inArray(conversations.assignedTeamId, allowedTeamIds);
    const ticketTeamFilter =
      allowedTeamIds === null
        ? undefined
        : allowedTeamIds.length === 0
          ? sql`false`
          : inArray(tickets.assigneeTeamId, allowedTeamIds);
    const since = new Date(Date.now() - query.days * 86_400_000);
    const convScope = and(
      gt(conversations.createdAt, since),
      realConversation,
      eq(conversations.visibility, "shared"),
      sql`coalesce(${conversations.endReason}, '') <> 'spam'`,
      convTeamFilter,
    );
    const followUpMetaRows = await db
      .select({
        prevId: sql<string>`${conversationMessages.metadata}->>'previousConversationId'`,
      })
      .from(conversationMessages)
      .where(
        and(
          sql`${conversationMessages.metadata}->>'systemKind' = 'follow_up_created'`,
          sql`${conversationMessages.metadata}->>'previousConversationId' is not null`,
        ),
      )
      .limit(1000);
    const followUpPrevIds = Array.from(
      new Set(
        followUpMetaRows
          .map((r) => r.prevId)
          .filter((id): id is string =>
            Boolean(id && /^conversation_[0-9a-z]{26}$/.test(id)),
          ),
      ),
    );
    const followUpReopenedSql =
      followUpPrevIds.length > 0
        ? inArray(conversations.id, followUpPrevIds as never[])
        : sql`false`;
    const [convSummary] = await db
      .select({
        resolvedCount: sql<number>`count(*) filter (where ${conversations.resolvedAt} is not null or ${conversations.reopenedCount} > 0 or ${followUpReopenedSql})::int`,
        reopenedCount: sql<number>`count(*) filter (where ${conversations.reopenedCount} > 0 or ${followUpReopenedSql})::int`,
      })
      .from(conversations)
      .innerJoin(principal, eq(principal.id, conversations.visitorPrincipalId))
      .where(convScope);
    const topConvs = await db
      .select({
        id: conversations.id,
        subject: conversations.subject,
        reopenedCount: conversations.reopenedCount,
        updatedAt: conversations.updatedAt,
      })
      .from(conversations)
      .innerJoin(principal, eq(principal.id, conversations.visitorPrincipalId))
      .where(and(convScope, gt(conversations.reopenedCount, 0)))
      .orderBy(desc(conversations.reopenedCount), desc(conversations.updatedAt))
      .limit(10);

    const ticketScope = and(
      isNull(tickets.deletedAt),
      gt(tickets.createdAt, since),
      sql`not ${testRequester}`,
      ticketTeamFilter,
    );
    const [ticketSummary] = await db
      .select({
        resolvedCount: sql<number>`count(*) filter (where ${tickets.resolvedAt} is not null or ${tickets.reopenedCount} > 0)::int`,
        reopenedCount: sql<number>`count(*) filter (where ${tickets.reopenedCount} > 0)::int`,
      })
      .from(tickets)
      .where(ticketScope);
    const topTickets = await db
      .select({
        id: tickets.id,
        number: tickets.number,
        title: tickets.title,
        reopenedCount: tickets.reopenedCount,
        updatedAt: tickets.updatedAt,
      })
      .from(tickets)
      .where(and(ticketScope, gt(tickets.reopenedCount, 0)))
      .orderBy(desc(tickets.reopenedCount), desc(tickets.updatedAt))
      .limit(10);

    const rate = (reopened: number, resolved: number) =>
      resolved > 0 ? Math.round((reopened / resolved) * 1000) / 10 : 0;

    return {
      days: query.days,
      conversations: {
        resolvedCount: convSummary?.resolvedCount ?? 0,
        reopenedCount: convSummary?.reopenedCount ?? 0,
        reopenRatePercent: rate(
          convSummary?.reopenedCount ?? 0,
          convSummary?.resolvedCount ?? 0,
        ),
        topReopened: topConvs,
      },
      tickets: {
        resolvedCount: ticketSummary?.resolvedCount ?? 0,
        reopenedCount: ticketSummary?.reopenedCount ?? 0,
        reopenRatePercent: rate(
          ticketSummary?.reopenedCount ?? 0,
          ticketSummary?.resolvedCount ?? 0,
        ),
        topReopened: topTickets,
      },
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...getReopenReport,
);
