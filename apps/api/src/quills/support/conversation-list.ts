// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import {
  and,
  eq,
  exists,
  gte,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
  type AnyColumn,
  type SQL,
} from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { pagingNumber, z } from "../../openapi";
import { principal, user } from "../../database/quills/schema/auth";
import {
  conversationMessageMentions,
  conversationMessages,
  conversations,
  conversationTagAssignments,
} from "../../database/quills/schema/conversation";
import type { Database, QuillsActor } from "../framework/define-route";
import {
  findConversation,
  notFound,
  priorities,
  realConversation,
  selectConversations,
  statuses,
  toItems,
  unreadByTeam,
} from "./conversation-model";
import { inAssistantBucket } from "./assistant-buckets";
import { conversationVisibilitySql } from "./visibility";

// The teammate inbox list: filters, five sorts and a keyset cursor re-read from the database.

export const listFilters = z.object({
  assistant: z
    .enum(["all", "pending", "escalated", "resolved"])
    .optional()
    .openapi({
      description:
        "Only conversations handled by the AI agent, optionally limited to an assistant inbox bucket.",
      example: "pending",
    }),
  status: z.enum(statuses).optional().openapi({
    description:
      "Only conversations with this status. `open`: active; `snoozed`: set aside until a wake time or the customer's reply; `closed`: ended. Omit for every status.",
    example: "open",
  }),
  priority: z.enum(priorities).optional().openapi({
    description:
      "Only items with this priority. For conversations, `none` means no priority set. Omit for every priority.",
    example: "urgent",
  }),
  assignee: z
    .union([
      z.enum(["mine", "unassigned"]),
      flexibleToTypeIdSchema("principal"),
    ])
    .optional()
    .openapi({
      description:
        "Only items with this assigned teammate: `mine` for the caller, `unassigned` for items with no assigned teammate, or a teammate's principal ID (TypeID or UUID). Omit for any assignee.",
      example: "mine",
    }),
  teamId: flexibleToTypeIdSchema("team").optional().openapi({
    description:
      "Only items assigned to this team. Accepts the TypeID or its UUID.",
    example: "team_01m8rxv9wze05sk3nqtd18s18g",
  }),
  visitorPrincipalId: flexibleToTypeIdSchema("principal").optional().openapi({
    description:
      "Only conversations with this visitor (customer). Accepts the principal TypeID or its UUID.",
    example: "principal_01m8rxv9wze05sk3mrfwrkfn67",
  }),
  tagId: flexibleToTypeIdSchema("conversation_tag").optional().openapi({
    description:
      "Only conversations that carry this tag. Accepts the TypeID or its UUID.",
    example: "conversation_tag_01m8rxv9wze05sk3nrfb1dvz76",
  }),
  channel: z.enum(conversations.channel.enumValues).optional().openapi({
    description:
      "Only conversations currently on this channel: `messenger` (in-app chat), `email` or `github`.",
    example: "email",
  }),
  source: z.string().trim().min(1).max(32).optional().openapi({
    description:
      "Only conversations that arrived from this source, such as `widget`, `portal`, `email`, `github` or `ticket_form`. Exact match, up to 32 characters.",
    example: "widget",
  }),
  waitingOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true")
    .openapi({
      description:
        "`true` lists only conversations where the customer is waiting for a reply (`waitingSince` is set). Defaults to `false`.",
      example: "true",
    }),
  updatedSince: z.iso.datetime({ offset: true }).max(64).optional().openapi({
    description:
      "Only conversations whose `updatedAt` is at or after this time, for an integration that syncs changes. ISO 8601 with a UTC offset. Conversations with no recorded change (`updatedAt` null) are left out.",
    example: "2026-03-14T00:00:00Z",
  }),
  /** Only conversations with a customer message after the team last read them. */
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true")
    .openapi({
      description:
        "`true` lists only conversations with a customer message (not deleted) after the team's read mark. Defaults to `false`.",
      example: "true",
    }),
  view: z
    .enum(["all", "mentions", "spam", "created_by_me", "archived"])
    .default("all")
    .openapi({
      description:
        "Saved slice of the inbox. `all`: every conversation that isn't archived or ended as spam. `mentions`: conversations where an internal note (not deleted) mentions the caller. `spam`: closed conversations ended as spam. `created_by_me`: conversations whose first sent, undeleted message is a teammate message from the caller. `archived`: archived conversations only, spam included. Every view except `spam` and `archived` leaves out spam-ended conversations, and every view except `archived` leaves out archived ones. Defaults to `all`.",
      example: "all",
    }),
  search: z.string().trim().max(200).optional().openapi({
    description:
      "Case-insensitive text to look for. A conversation matches when its subject, the visitor's name or the text of one of its sent, undeleted messages (internal notes included) contains it. Up to 200 characters.",
    example: "password reset",
  }),
  sort: z
    .enum(["recent", "oldest", "created", "waiting", "priority"])
    .default("recent")
    .openapi({
      description:
        "Sort order. `recent`: latest `lastMessageAt` first. `oldest`: earliest `lastMessageAt` first. `created`: newest `createdAt` first. `waiting`: longest-waiting customer first (earliest `waitingSince`), conversations nobody is waiting on last. `priority`: `urgent` to `none`, then latest `lastMessageAt`. Ties break by ID. Defaults to `recent`.",
      example: "recent",
    }),
  cursor: flexibleToTypeIdSchema("conversation").optional().openapi({
    description:
      "`nextCursor` from the previous page: the ID of its last conversation. Returns the conversations after it in the same sort, filters and view. A cursor that isn't a conversation the caller can see fails with 404.",
    example: "conversation_01m8rxv9wze05sk3mqg8q40byn",
  }),
  limit: pagingNumber(1, 100, 25).openapi({
    description: "Maximum number of items to return, 1 to 100. Defaults to 25.",
    example: 25,
  }),
});
export type ListFilters = z.output<typeof listFilters>;

const rank = sql`(case ${conversations.priority} when 'urgent' then 4 when 'high' then 3 when 'medium' then 2 when 'low' then 1 else 0 end)`;
// ponytail: the coalesce keeps "nobody waiting" last without a NULLS LAST keyset; it skips the waiting index.
const waiting = sql`coalesce(${conversations.waitingSince}, 'infinity'::timestamptz)`;
const sorts: Record<
  ListFilters["sort"],
  { keys: (AnyColumn | SQL)[]; ascending: boolean }
> = {
  recent: {
    keys: [conversations.lastMessageAt, conversations.id],
    ascending: false,
  },
  oldest: {
    keys: [conversations.lastMessageAt, conversations.id],
    ascending: true,
  },
  created: {
    keys: [conversations.createdAt, conversations.id],
    ascending: false,
  },
  waiting: { keys: [waiting, conversations.id], ascending: true },
  priority: {
    keys: [rank, conversations.lastMessageAt, conversations.id],
    ascending: false,
  },
};

/** Rows strictly after the cursor row in the sort's order. The cursor row is compared in SQL, so sub-millisecond times stay exact. */
const afterCursor = (
  sort: ListFilters["sort"],
  cursor: NonNullable<ListFilters["cursor"]>,
) => {
  const { keys, ascending } = sorts[sort];
  const list = sql.join(keys, sql`, `);
  return sql`(${list}) ${ascending ? sql`>` : sql`<`} (select ${list} from ${conversations} where ${eq(conversations.id, cursor)})`;
};

const escapeLike = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;
/** Not ended as spam: the inbox list's rule outside the spam view. */
export const notSpam = or(
  isNull(conversations.endReason),
  ne(conversations.endReason, "spam"),
);
/** Not archived: every inbox list and count except the archived view. */
export const notArchived = isNull(conversations.archivedAt);

export function visibleList(
  actor: QuillsActor,
  allowedTeamIds?: readonly NonNullable<ListFilters["teamId"]>[] | null,
) {
  return and(
    realConversation,
    conversationVisibilitySql(actor.principalId),
    allowedTeamIds
      ? inArray(conversations.assignedTeamId, allowedTeamIds)
      : undefined,
  )!;
}

type Filters = Omit<ListFilters, "sort" | "cursor" | "limit">;
function listScope(actor: QuillsActor, filters: Filters) {
  return and(
    // An archived thread leaves every other view, spam too; only the archived view lists it.
    filters.view === "archived"
      ? isNotNull(conversations.archivedAt)
      : notArchived,
    // A spam-ended thread leaves every triage view; only the spam and archived views list it.
    filters.view === "spam"
      ? and(
          eq(conversations.status, "closed"),
          eq(conversations.endReason, "spam"),
        )
      : filters.view === "archived"
        ? undefined
        : notSpam,
    filters.status ? eq(conversations.status, filters.status) : undefined,
    filters.priority ? eq(conversations.priority, filters.priority) : undefined,
    filters.assignee === "mine"
      ? eq(conversations.assignedAgentPrincipalId, actor.principalId)
      : filters.assignee === "unassigned"
        ? isNull(conversations.assignedAgentPrincipalId)
        : filters.assignee
          ? eq(conversations.assignedAgentPrincipalId, filters.assignee)
          : undefined,
  );
}
function itemFilters(db: Database, filters: Filters) {
  return and(
    filters.assistant ? inAssistantBucket(db, filters.assistant) : undefined,
    filters.teamId
      ? eq(conversations.assignedTeamId, filters.teamId)
      : undefined,
    filters.visitorPrincipalId
      ? eq(conversations.visitorPrincipalId, filters.visitorPrincipalId)
      : undefined,
    filters.channel ? eq(conversations.channel, filters.channel) : undefined,
    filters.source ? eq(conversations.source, filters.source) : undefined,
    filters.waitingOnly ? isNotNull(conversations.waitingSince) : undefined,
    filters.updatedSince
      ? gte(conversations.updatedAt, new Date(filters.updatedSince))
      : undefined,
    filters.unreadOnly
      ? exists(
          db
            .select({ one: sql`1` })
            .from(conversationMessages)
            .where(
              and(
                sql`${conversationMessages.conversationId} = ${conversations.id}`,
                unreadByTeam,
              ),
            ),
        )
      : undefined,
    filters.tagId
      ? inArray(
          conversations.id,
          db
            .select({ id: conversationTagAssignments.conversationId })
            .from(conversationTagAssignments)
            .where(
              eq(conversationTagAssignments.conversationTagId, filters.tagId),
            ),
        )
      : undefined,
  );
}

export function matchesListFilters(
  db: Database,
  actor: QuillsActor,
  filters: Filters,
): SQL {
  const search = filters.search && escapeLike(filters.search);
  return and(
    listScope(actor, filters),
    itemFilters(db, filters),
    // The principal is always the caller; never a client-supplied ID.
    filters.view === "mentions"
      ? inArray(
          conversations.id,
          db
            .select({ id: conversationMessages.conversationId })
            .from(conversationMessageMentions)
            .innerJoin(
              conversationMessages,
              eq(
                conversationMessages.id,
                conversationMessageMentions.conversationMessageId,
              ),
            )
            .where(
              and(
                eq(conversationMessageMentions.principalId, actor.principalId),
                eq(conversationMessages.isInternal, true),
                isNull(conversationMessages.deletedAt),
              ),
            ),
        )
      : undefined,
    // The first live message is an agent message by the caller. The ordered limit reads one row per conversation.
    filters.view === "created_by_me"
      ? sql`(select (m.sender_type = 'agent' and m.principal_id = ${sql.param(actor.principalId, conversationMessages.principalId)}) from ${conversationMessages} m where m.conversation_id = ${conversations.id} and m.deleted_at is null and m.send_status = 'sent' order by m.created_at, m.id limit 1)`
      : undefined,
    search
      ? or(
          sql`${conversations.subject} ilike ${search}`,
          sql`coalesce(${user.name}, ${principal.displayName}) ilike ${search}`,
          exists(
            db
              .select({ one: sql`1` })
              .from(conversationMessages)
              .where(
                and(
                  sql`${conversationMessages.conversationId} = ${conversations.id}`,
                  eq(conversationMessages.sendStatus, "sent"),
                  isNull(conversationMessages.deletedAt),
                  sql`${conversationMessages.content} ilike ${search}`,
                ),
              ),
          ),
        )
      : undefined,
  )!;
}

/** One page of conversations. A cursor is a conversation of this workspace; a missing one is 404. */
export async function listConversations(
  db: Database,
  actor: QuillsActor,
  filters: ListFilters,
  allowedTeamIds?: readonly NonNullable<ListFilters["teamId"]>[] | null,
  options?: { aiOnly?: boolean },
) {
  if (filters.cursor) {
    const cur = await findConversation(db, filters.cursor);
    if (
      allowedTeamIds &&
      (!cur.assignedTeamId || !allowedTeamIds.includes(cur.assignedTeamId))
    ) {
      throw notFound("Conversation");
    }
  }
  const { keys, ascending } = sorts[filters.sort];
  const rows = await selectConversations(
    db,
    and(
      visibleList(actor, allowedTeamIds),
      matchesListFilters(db, actor, filters),
      options?.aiOnly
        ? and(
            eq(conversations.visibility, "shared"),
            eq(conversations.aiExcluded, false),
          )
        : undefined,
      filters.cursor ? afterCursor(filters.sort, filters.cursor) : undefined,
    ),
  )
    .orderBy(
      ...keys.map((key) => (ascending ? sql`${key} asc` : sql`${key} desc`)),
    )
    .limit(filters.limit + 1);
  const hasMore = rows.length > filters.limit;
  const items = await toItems(db, rows.slice(0, filters.limit));
  return { items, nextCursor: hasMore ? items.at(-1)!.id : null, hasMore };
}

/** Open, real, non-spam, unarchived conversations: the queue the inbox counts. */
export const openQueue = and(
  realConversation,
  eq(conversations.status, "open"),
  notSpam,
  notArchived,
)!;

/** Apply inbox visibility before either reporting route counts or limits rows. */
export function visibleQueue(
  actor: QuillsActor,
  teams: readonly NonNullable<ListFilters["teamId"]>[] | null,
) {
  return and(
    openQueue,
    conversationVisibilitySql(actor.principalId),
    teams ? inArray(conversations.assignedTeamId, teams) : undefined,
  );
}
