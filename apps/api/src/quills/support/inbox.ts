import { and, asc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { isTypeId, type TypeId } from "@kaneo/ids";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { conversations } from "../../database/quills/schema/conversation";
import { segments, userSegments } from "../../database/quills/schema/segments";
import {
  ticketConversations,
  tickets,
} from "../../database/quills/schema/tickets";
import { defineQuillsRoute } from "../framework/define-route";
import { listConversations, listFilters, openQueue } from "./conversation-list";
import { conversationItem } from "./conversation-model";
import { resolveAllowedTeamIds } from "./team-scope";
import {
  conversationLinked,
  listTicketPage,
  statusIn,
  testRequester,
} from "./ticket-list";
import { ticketSchema } from "./ticket-view";

// The unified inbox (the source's inbox.query.ts): the conversation and ticket branches, each
// paged by its own keyset cursor, merged into one page. A customer ticket with a linked
// conversation lists once, as that conversation. Test customers' threads stay out, as in the lists.

const facets = {
  open: { conversation: "open", ticket: "open" },
  waiting: { conversation: "snoozed", ticket: "pending" },
  closed: { conversation: "closed", ticket: "closed" },
  all: { conversation: undefined, ticket: undefined },
} as const;
const RANK: Record<string, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

type Cursor = {
  c: TypeId<"conversation"> | null;
  t: TypeId<"ticket"> | null;
};
const badCursor = () => new HTTPException(400, { message: "Invalid cursor" });
/** The opaque cursor carries each branch's own keyset cursor. */
function readCursor(value: string | undefined): Cursor {
  if (!value) return { c: null, t: null };
  let parsed: { c?: unknown; t?: unknown };
  try {
    parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
  } catch {
    throw badCursor();
  }
  const { c = null, t = null } = parsed ?? {};
  if (
    (c !== null && (typeof c !== "string" || !isTypeId(c, "conversation"))) ||
    (t !== null && (typeof t !== "string" || !isTypeId(t, "ticket")))
  )
    throw badCursor();
  return { c, t } as Cursor;
}
const writeCursor = (cursor: Cursor) =>
  Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");

type Item =
  | {
      kind: "conversation";
      conversation: Awaited<
        ReturnType<typeof listConversations>
      >["items"][number];
    }
  | {
      kind: "ticket";
      ticket: Awaited<ReturnType<typeof listTicketPage>>["items"][number];
    };
const time = (value: Date | string | null | undefined) =>
  value ? new Date(value).getTime() : 0;
const activity = (item: Item) =>
  item.kind === "conversation"
    ? time(item.conversation.lastMessageAt ?? item.conversation.createdAt)
    : time(item.ticket.updatedAt);
const created = (item: Item) =>
  time(
    item.kind === "conversation"
      ? item.conversation.createdAt
      : item.ticket.createdAt,
  );
const priority = (item: Item) =>
  RANK[
    item.kind === "conversation"
      ? item.conversation.priority
      : item.ticket.priority
  ] ?? 0;
/** True when `a` comes before `b`: each branch keeps its own order; a tie goes to the conversation. */
const before = {
  recent: (a: Item, b: Item) => activity(a) >= activity(b),
  oldest: (a: Item, b: Item) => activity(a) <= activity(b),
  created: (a: Item, b: Item) => created(a) >= created(b),
  priority: (a: Item, b: Item) =>
    priority(a) > priority(b) ||
    (priority(a) === priority(b) && activity(a) >= activity(b)),
};

const listInbox = defineQuillsRoute({
  method: "get",
  path: "/inbox",
  operationId: "listQuillsInboxItems",
  summary: "List the inbox: conversations and tickets",
  description:
    "Lists conversations and tickets in one page, merged in the requested sort (by default newest activity first: a conversation's last message, a ticket's last change). `facet` maps to a conversation status (`waiting` = `snoozed`) and a ticket status category (`waiting` = `pending`). A customer ticket with a linked conversation lists once, as that conversation. Test customers' conversations and tickets are left out, and conversations follow `view` (by default no spam-ended or archived ones). A conversation-only filter (`visitorPrincipalId`, `tagId`, `channel`, `source`, `waitingOnly`, `unreadOnly`, or a `view` other than `all`) lists conversations only. `updatedSince` filters conversations only; tickets aren't filtered by it. For tickets, `search` matches the title or the ticket number (`123` or `#123`). Each page holds up to `limit` items; pass `nextCursor` as `cursor` for the next page with the same filters and sort (an unreadable cursor returns 400). Requires the `read` permission; a caller without the `update` permission who belongs to teams sees only items assigned to those teams.",
  action: "read",
  callerActions: true,
  query: listFilters.omit({ status: true, sort: true, cursor: true }).extend({
    facet: z
      .enum(["open", "waiting", "closed", "all"])
      .default("open")
      .openapi({
        description:
          "Inbox tab. `open`: open conversations and tickets in an `open` status category; `waiting`: snoozed conversations and tickets in a `pending` category; `closed`: closed conversations and tickets in a `closed` category; `all`: every status. Defaults to `open`.",
        example: "open",
      }),
    kind: z.enum(["conversation", "ticket"]).optional().openapi({
      description:
        "Only one kind of item. `conversation`: conversations only; `ticket`: tickets only. Omit for both.",
      example: "ticket",
    }),
    sort: z
      .enum(["recent", "oldest", "created", "priority"])
      .default("recent")
      .openapi({
        description:
          "Sort order across both kinds. `recent`: latest activity first (a conversation's last message or creation, a ticket's last change); `oldest`: earliest activity first; `created`: newest first; `priority`: `urgent` to lowest, then latest activity. On a tie the conversation comes first. Defaults to `recent`.",
        example: "recent",
      }),
    cursor: z.string().min(1).max(300).optional().openapi({
      description:
        "Opaque `nextCursor` from the previous page, up to 300 characters. Omit for the first page.",
      example:
        "eyJjIjoiY29udmVyc2F0aW9uXzAxbThyeHY5d3plMDVzazNtYzJ4NXNzN2Q4IiwidCI6bnVsbH0",
    }),
  }),
  response: z.object({
    // One closed object: `conversation` is set for a conversation item, `ticket` for a ticket item.
    items: z
      .array(
        z
          .object({
            kind: z.enum(["conversation", "ticket"]).openapi({
              description:
                "Item kind. `conversation`: `conversation` is set; `ticket`: `ticket` is set.",
              example: "conversation",
            }),
            conversation: conversationItem.optional().openapi({
              description:
                "The conversation, when `kind` is `conversation`. Absent for a ticket.",
            }),
            ticket: ticketSchema.optional(),
          })
          .openapi({
            description:
              "One inbox item: a conversation (with `conversation` set) or a ticket (with `ticket` set).",
          }),
      )
      .openapi({ description: "Inbox items in the requested sort." }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Opaque cursor for the next page, to pass as `cursor`. Null on the last page.",
      example:
        "eyJjIjoiY29udmVyc2F0aW9uXzAxbThyeHY5d3plMDVzazNtYzJ4NXNzN2Q4IiwidCI6bnVsbH0",
    }),
    hasMore: z.boolean().openapi({
      description: "Whether more items follow this page.",
      example: true,
    }),
  }),
  responseDescription: "One page of inbox items",
  errors: {
    404: "The conversation or ticket that the cursor continues from no longer exists or isn't visible to the caller",
    409: "Not returned by this route",
  },
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    query: { facet, kind, cursor: token, ...filters },
  }) => {
    const allowedTeamIds = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const cursor = readCursor(token);
    const conversationOnly = Boolean(
      filters.visitorPrincipalId ||
      filters.tagId ||
      filters.channel ||
      filters.source ||
      filters.waitingOnly ||
      filters.unreadOnly ||
      filters.view !== "all",
    );
    const conversationPage =
      kind === "ticket"
        ? { items: [], hasMore: false }
        : await listConversations(
            db,
            actor,
            {
              ...filters,
              status: facets[facet].conversation,
              cursor: cursor.c ?? undefined,
            },
            allowedTeamIds,
          );
    const ticketPage =
      kind === "conversation" || conversationOnly
        ? { items: [], hasMore: false }
        : await listTicketPage(db, actor, {
            statusCategory: facets[facet].ticket,
            priority: filters.priority,
            assignee: filters.assignee === "mine" ? "me" : filters.assignee,
            teamId: filters.teamId,
            search: filters.search || undefined,
            sort: filters.sort,
            cursor: cursor.t ?? undefined,
            limit: filters.limit,
            excludeConversationLinked: true,
            realOnly: true,
            allowedTeamIds,
          });
    const left: Item[] = conversationPage.items.map((conversation) => ({
      kind: "conversation",
      conversation,
    }));
    const right: Item[] = ticketPage.items.map((ticket) => ({
      kind: "ticket",
      ticket,
    }));
    const items: Item[] = [];
    while (items.length < filters.limit && (left.length || right.length))
      items.push(
        !right.length ||
          (left.length && before[filters.sort](left[0]!, right[0]!))
          ? left.shift()!
          : right.shift()!,
      );
    const hasMore =
      conversationPage.hasMore ||
      ticketPage.hasMore ||
      left.length > 0 ||
      right.length > 0;
    const last = (wanted: Item["kind"]) =>
      [...items].reverse().find((item) => item.kind === wanted);
    const lastConversation = last("conversation");
    const lastTicket = last("ticket");
    return {
      items,
      nextCursor: hasMore
        ? writeCursor({
            c:
              lastConversation?.kind === "conversation"
                ? lastConversation.conversation.id
                : cursor.c,
            t:
              lastTicket?.kind === "ticket"
                ? (lastTicket.ticket.id as TypeId<"ticket">)
                : cursor.t,
          })
        : null,
      hasMore,
    };
  },
});

const inboxCounts = defineQuillsRoute({
  method: "get",
  path: "/inbox/counts",
  operationId: "fetchQuillsInboxCounts",
  summary: "Count the open inbox queues",
  description:
    "Counts the open inbox queues: open conversations assigned to the caller and unassigned ones; open tickets by type, where the customer count includes open conversations paired with a customer ticket (a pair counts once, as in the list); and test conversations in any status. Test customers' threads, spam-ended and archived conversations aren't counted in the queues. Requires the `read` permission; for a caller without the `update` permission who belongs to teams, only items assigned to those teams count.",
  action: "read",
  callerActions: true,
  response: z.object({
    mine: z.number().openapi({
      description:
        "Number of open conversations assigned to the caller, excluding spam-ended, archived and test conversations.",
      example: 7,
    }),
    unassigned: z.number().openapi({
      description:
        "Number of open conversations with no assigned teammate, excluding spam-ended, archived and test conversations.",
      example: 3,
    }),
    ticketsByType: z
      .object({
        customer: z.number().openapi({
          description:
            "Number of open customer tickets without a linked conversation, plus open conversations paired with a customer ticket (each pair counts once).",
          example: 12,
        }),
        back_office: z.number().openapi({
          description: "Number of open back-office tickets.",
          example: 4,
        }),
        tracker: z.number().openapi({
          description: "Number of open tracker tickets.",
          example: 1,
        }),
      })
      .openapi({
        description:
          "Open tickets (status category `open`) by category, excluding test customers' tickets.",
      }),
    test: z.number().openapi({
      description:
        "Number of test conversations (started by a teammate's test customer) in any status.",
      example: 2,
    }),
  }),
  responseDescription: "The open queue counts",
  errors: {
    404: "Not returned by this route",
    409: "Not returned by this route",
  },
  handler: async ({ db, workspaceId, actor, actions }) => {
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
    const test = sql`${principal.testOwnerPrincipalId} is not null`;
    const [row] = await db
      .select({
        mine: sql<number>`count(*) filter (where ${openQueue} and ${eq(conversations.assignedAgentPrincipalId, actor.principalId)})::int`,
        unassigned: sql<number>`count(*) filter (where ${openQueue} and ${isNull(conversations.assignedAgentPrincipalId)})::int`,
        pair: sql<number>`count(*) filter (where ${openQueue} and exists (select 1 from ${ticketConversations} tc where tc.conversation_id = ${conversations.id} and tc.ticket_type = 'customer'))::int`,
        test: sql<number>`count(*) filter (where ${test})::int`,
      })
      .from(conversations)
      .innerJoin(principal, eq(principal.id, conversations.visitorPrincipalId))
      .where(and(or(openQueue, test), convTeamFilter));
    const byType = await db
      .select({ type: tickets.type, count: sql<number>`count(*)::int` })
      .from(tickets)
      .where(
        and(
          isNull(tickets.deletedAt),
          statusIn(db, "category", "open"),
          sql`not ${conversationLinked}`,
          sql`not ${testRequester}`,
          ticketTeamFilter,
        ),
      )
      .groupBy(tickets.type);
    const count = (type: string) =>
      byType.find((entry) => entry.type === type)?.count ?? 0;
    return {
      mine: row?.mine ?? 0,
      unassigned: row?.unassigned ?? 0,
      ticketsByType: {
        customer: count("customer") + (row?.pair ?? 0),
        back_office: count("back_office"),
        tracker: count("tracker"),
      },
      test: row?.test ?? 0,
    };
  },
});

const inboxSegments = defineQuillsRoute({
  method: "get",
  path: "/inbox/segments",
  operationId: "fetchQuillsInboxSegmentsWithCounts",
  summary: "List segments with their open conversation counts",
  description:
    "Lists the workspace's live customer segments by name, at most 500 with no pagination, each with the number of open conversations whose customer is a member. Test, spam-ended and archived conversations aren't counted. Requires the `read` permission; for a caller without the `update` permission who belongs to teams, only conversations assigned to those teams count.",
  action: "read",
  callerActions: true,
  response: z.object({
    items: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Segment ID (TypeID).",
            example: "segment_01m8rzdgxqecrb4122hfmgm2he",
          }),
          name: z.string().openapi({
            description: "Segment name.",
            example: "Enterprise customers",
          }),
          color: z.string().openapi({
            description:
              "Badge color as a six-digit hex code in `#RRGGBB` form.",
            example: "#6366f1",
          }),
          count: z.number().openapi({
            description:
              "Number of open conversations whose customer is in the segment. Zero when there are none.",
            example: 5,
          }),
        }),
      )
      .openapi({ description: "Live segments, ordered by name." }),
  }),
  responseDescription: "The segments with their open conversation counts",
  errors: {
    404: "Not returned by this route",
    409: "Not returned by this route",
  },
  handler: async ({ db, workspaceId, actor, actions }) => {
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
    // Start from the open queue (small), not from every segment membership.
    const counted = db
      .select({
        segmentId: userSegments.segmentId,
        count: sql<number>`count(distinct ${conversations.id})::int`.as(
          "count",
        ),
      })
      .from(conversations)
      .innerJoin(principal, eq(principal.id, conversations.visitorPrincipalId))
      .innerJoin(
        userSegments,
        eq(userSegments.principalId, conversations.visitorPrincipalId),
      )
      .where(and(openQueue, convTeamFilter))
      .groupBy(userSegments.segmentId)
      .as("counted");
    const rows = await db
      .select({
        id: segments.id,
        name: segments.name,
        color: segments.color,
        count: sql<number>`coalesce(${counted.count}, 0)::int`,
      })
      .from(segments)
      .leftJoin(counted, eq(counted.segmentId, segments.id))
      .where(isNull(segments.deletedAt))
      .orderBy(asc(segments.name))
      .limit(500);
    return { items: rows };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listInbox)
  .openapi(...inboxCounts)
  .openapi(...inboxSegments);
