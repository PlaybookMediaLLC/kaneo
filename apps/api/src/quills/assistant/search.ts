import type { TypeId } from "@kaneo/ids";
import {
  and,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
  type AnyColumn,
  type SQL,
} from "drizzle-orm";
import {
  apiRouter,
  nullableResponseTimestamp,
  pagingNumber,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal, user } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import { changelogEntries } from "../../database/quills/schema/changelog";
import { companies } from "../../database/quills/schema/companies";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { helpCenterArticles } from "../../database/quills/schema/kb";
import { posts } from "../../database/quills/schema/posts";
import {
  ticketConversations,
  tickets,
} from "../../database/quills/schema/tickets";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { memberUserIds } from "../framework/platform-reads";
import { isCustomer, realEmail } from "../directory/customer";
import { filterConditions, filters } from "../feedback/post-filters";
import { loadProjects } from "../feedback/visibility";
import { notSpam } from "../support/conversation-list";
import { realConversation } from "../support/conversation-model";
import { resolveAllowedTeamIds } from "../support/team-scope";
import { conversationVisibilitySql } from "../support/visibility";
import { testRequester } from "../support/ticket-list";
import {
  bestFirst,
  likeText,
  MIN_CONTAINS_LENGTH,
  searchExcerpt,
  textOrTitle,
  titleContains,
  titleTier,
} from "./search-match";

// Workspace search (the source's ask-search.ts): one ranked list over every kind. Each kind applies
// the visibility rule of its own list in its WHERE clause, before its LIMIT. See ROUTES.md.

const KINDS = [
  "post",
  "conversation",
  "ticket",
  "article",
  "changelog",
  "person",
  "teammate",
  "company",
] as const;
type Kind = (typeof KINDS)[number];
/** The shortest query that searches records. */
const MIN_LENGTH = 2;
/** How deep pages go before the list stops. */
const MAX_DEPTH = 100;

type Search = {
  text: string;
  tsq: SQL;
  /** Rows each kind keeps: enough to know this page and whether another follows. */
  depth: number;
  projects: string[];
  members: string[];
  allowedTeamIds: TypeId<"team">[] | null;
  actorPrincipalId: TypeId<"principal">;
};
type Row = {
  id: string;
  title: string | null;
  content?: string | null;
  subtitle?: string | null;
  updatedAt: Date | null;
  score: number;
};

/** Kept identical to listQuillsChangelog and changelog_entries_search_idx. */
const changelogVector = sql`to_tsvector('english', coalesce(${changelogEntries.title}, '') || ' ' || coalesce(${changelogEntries.content}, ''))`;
const excerptOf = (column: SQL | AnyColumn) =>
  sql<string>`left(${column}, 2000)`;

/**
 * Each parent's best live message that matches the query (internal notes too, as the inbox search),
 * as `best(parent_id, rank, message_id)`. `parent` names the message's parent record.
 */
function bestMessages(db: Database, s: Search, parent: SQL, paired = false) {
  const rank = sql`ts_rank(${conversationMessages.searchVector}, ${s.tsq}, 32)`;
  let query = db
    .selectDistinctOn([parent], {
      parentId: sql<string>`${parent}`.as("parent_id"),
      rank: sql<number>`${rank}`.as("rank"),
      messageId: sql<string>`${conversationMessages.id}`.as("message_id"),
    })
    .from(conversationMessages)
    .$dynamic();
  // A customer ticket's messages live on its paired conversation; enforce private conversation visibility (#301).
  if (paired) {
    query = query
      .leftJoin(
        ticketConversations,
        and(
          eq(
            ticketConversations.conversationId,
            conversationMessages.conversationId,
          ),
          eq(ticketConversations.ticketType, "customer"),
        ),
      )
      .leftJoin(
        conversations,
        eq(conversations.id, conversationMessages.conversationId),
      );
  }
  return query
    .where(
      and(
        isNull(conversationMessages.deletedAt),
        eq(conversationMessages.sendStatus, "sent"),
        sql`${conversationMessages.searchVector} @@ ${s.tsq}`,
        sql`${parent} is not null`,
        paired
          ? or(
              isNull(conversationMessages.conversationId),
              conversationVisibilitySql(s.actorPrincipalId),
            )
          : undefined,
      ),
    )
    .orderBy(parent, sql`${rank} desc`, desc(conversationMessages.createdAt))
    .as("best");
}
/** The kept message's text, read by primary key for the result rows only. */
const matchedText = (messageId: SQL.Aliased) =>
  sql<
    string | null
  >`(select left(m.content, 2000) from ${conversationMessages} m where m.id = ${messageId})`;

const searchers: Record<Kind, (db: Database, s: Search) => Promise<Row[]>> = {
  post: async (db, s) => {
    const match = textOrTitle(
      s.text,
      s.tsq,
      sql`${posts.searchVector}`,
      sql`${posts.title}`,
    );
    const score = sql<number>`${titleTier(s.text, sql`${posts.title}`)} + ${match.textScore}`;
    return db
      .select({
        id: posts.id,
        title: posts.title,
        content: excerptOf(posts.content),
        updatedAt: posts.updatedAt,
        score,
      })
      .from(posts)
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .where(
        and(filterConditions(db, filters.parse({}), s.projects), match.where),
      )
      .orderBy(...bestFirst(score, posts.updatedAt, posts.id))
      .limit(s.depth);
  },
  conversation: async (db, s) => {
    if (s.allowedTeamIds !== null && s.allowedTeamIds.length === 0) return [];
    const best = bestMessages(
      db,
      s,
      sql`${conversationMessages.conversationId}`,
    );
    const subject = textOrTitle(
      s.text,
      s.tsq,
      sql`to_tsvector('english', coalesce(${conversations.subject}, ''))`,
      sql`${conversations.subject}`,
    );
    const score = sql<number>`${titleTier(s.text, sql`${conversations.subject}`)} + greatest(${subject.textScore}, coalesce(${best.rank}, 0))`;
    return db
      .select({
        id: conversations.id,
        title: sql<
          string | null
        >`coalesce(${conversations.subject}, ${principal.displayName})`,
        content: matchedText(best.messageId),
        updatedAt: conversations.updatedAt,
        score,
      })
      .from(conversations)
      .innerJoin(principal, eq(principal.id, conversations.visitorPrincipalId))
      .leftJoin(best, sql`${best.parentId} = ${conversations.id}`)
      .where(
        and(
          realConversation,
          conversationVisibilitySql(s.actorPrincipalId),
          notSpam,
          or(subject.where, isNotNull(best.parentId)),
          ...(s.allowedTeamIds !== null
            ? [inArray(conversations.assignedTeamId, s.allowedTeamIds)]
            : []),
        ),
      )
      .orderBy(...bestFirst(score, conversations.updatedAt, conversations.id))
      .limit(s.depth);
  },
  ticket: async (db, s) => {
    if (s.allowedTeamIds !== null && s.allowedTeamIds.length === 0) return [];
    const best = bestMessages(
      db,
      s,
      sql`coalesce(${conversationMessages.ticketId}, ${ticketConversations.ticketId})`,
      true,
    );
    const title = textOrTitle(
      s.text,
      s.tsq,
      sql`to_tsvector('english', ${tickets.title})`,
      sql`${tickets.title}`,
    );
    const score = sql<number>`${titleTier(s.text, sql`${tickets.title}`)} + greatest(${title.textScore}, coalesce(${best.rank}, 0))`;
    return db
      .select({
        id: tickets.id,
        title: tickets.title,
        content: matchedText(best.messageId),
        updatedAt: tickets.updatedAt,
        score,
      })
      .from(tickets)
      .leftJoin(best, sql`${best.parentId} = ${tickets.id}`)
      .where(
        and(
          isNull(tickets.deletedAt),
          sql`not ${testRequester}`,
          or(title.where, isNotNull(best.parentId)),
          ...(s.allowedTeamIds !== null
            ? [inArray(tickets.assigneeTeamId, s.allowedTeamIds)]
            : []),
        ),
      )
      .orderBy(...bestFirst(score, tickets.updatedAt, tickets.id))
      .limit(s.depth);
  },
  article: async (db, s) => {
    const match = textOrTitle(
      s.text,
      s.tsq,
      sql`${helpCenterArticles.searchVector}`,
      sql`${helpCenterArticles.title}`,
    );
    const score = sql<number>`${titleTier(s.text, sql`${helpCenterArticles.title}`)} + ${match.textScore}`;
    return db
      .select({
        id: helpCenterArticles.id,
        title: helpCenterArticles.title,
        content: excerptOf(helpCenterArticles.content),
        updatedAt: helpCenterArticles.updatedAt,
        score,
      })
      .from(helpCenterArticles)
      .where(and(isNull(helpCenterArticles.deletedAt), match.where))
      .orderBy(
        ...bestFirst(
          score,
          helpCenterArticles.updatedAt,
          helpCenterArticles.id,
        ),
      )
      .limit(s.depth);
  },
  changelog: async (db, s) => {
    const match = textOrTitle(
      s.text,
      s.tsq,
      changelogVector,
      sql`${changelogEntries.title}`,
    );
    const score = sql<number>`${titleTier(s.text, sql`${changelogEntries.title}`)} + ${match.textScore}`;
    return db
      .select({
        id: changelogEntries.id,
        title: changelogEntries.title,
        content: excerptOf(changelogEntries.content),
        updatedAt: changelogEntries.updatedAt,
        score,
      })
      .from(changelogEntries)
      .where(and(isNull(changelogEntries.deletedAt), match.where))
      .orderBy(
        ...bestFirst(score, changelogEntries.updatedAt, changelogEntries.id),
      )
      .limit(s.depth);
  },
  // People, teammates and companies match only by containing the query.
  person: async (db, s) => {
    if (s.text.length < MIN_CONTAINS_LENGTH) return [];
    const contains = `%${likeText(s.text)}%`;
    const score = titleTier(
      s.text,
      sql`${principal.displayName}`,
      sql`${user.name}`,
      sql`${user.email}`,
    );
    const rows = await db
      .select({
        id: principal.id,
        title: sql<
          string | null
        >`coalesce(nullif(coalesce(${principal.displayName}, ${user.name}), ''), ${user.email})`,
        subtitle: user.email,
        updatedAt: user.updatedAt,
        score,
      })
      .from(principal)
      .innerJoin(user, eq(user.id, principal.userId))
      .where(
        and(
          isCustomer,
          eq(principal.type, "user"),
          or(
            ilike(principal.displayName, contains),
            ilike(user.name, contains),
            ilike(user.email, contains),
          ),
        ),
      )
      .orderBy(...bestFirst(score, user.updatedAt, principal.id))
      .limit(s.depth);
    return rows.map((row) => ({ ...row, subtitle: realEmail(row.subtitle) }));
  },
  teammate: async (db, s) => {
    const contains = titleContains(s.text, principal.displayName);
    if (!contains) return [];
    const score = titleTier(s.text, sql`${principal.displayName}`);
    return (
      db
        .select({
          id: principal.id,
          title: principal.displayName,
          updatedAt: sql<Date | null>`null`,
          score,
        })
        .from(principal)
        .where(
          and(
            // The teammate principal of a current member, as listQuillsPrincipals.
            inArray(principal.kaneoUserId, s.members),
            contains,
          ),
        )
        // A principal has no update time: the ID breaks a tie, as in the merge.
        .orderBy(...bestFirst(score, null, principal.id))
        .limit(s.depth)
    );
  },
  company: async (db, s) => {
    if (s.text.length < MIN_CONTAINS_LENGTH) return [];
    const contains = `%${likeText(s.text)}%`;
    const score = titleTier(
      s.text,
      sql`${companies.name}`,
      sql`${companies.domain}`,
    );
    return db
      .select({
        id: companies.id,
        title: companies.name,
        subtitle: companies.domain,
        updatedAt: companies.updatedAt,
        score,
      })
      .from(companies)
      .where(
        or(ilike(companies.name, contains), ilike(companies.domain, contains)),
      )
      .orderBy(...bestFirst(score, companies.updatedAt, companies.id))
      .limit(s.depth);
  },
};

const result = z.object({
  kind: z.enum(KINDS).openapi({
    description:
      "The record's kind. person: a customer. teammate: a current workspace member's principal.",
    example: "post",
  }),
  id: z.string().openapi({
    description:
      "The record's ID; its prefix follows the kind (post_, conversation_, ticket_, article_, changelog_, principal_ for person and teammate, company_)",
    example: "post_01m8rxfrbhfzr9r837k90wcggm",
  }),
  title: z.string().openapi({
    description:
      "Display title: the post, ticket, article or changelog title, the conversation subject or customer name, the person's name or email, the teammate's name, or the company name. Empty string when the record has none.",
    example: "Export boards to CSV",
  }),
  excerpt: z.string().nullable().openapi({
    description:
      "Plain-text passage around the first query word found: from the record's content, or from a conversation's or ticket's best-matching message (internal notes included). Null for people, teammates and companies, and for a conversation or ticket matched only by its subject or title.",
    example: "…we need to export every board to CSV for our quarterly review…",
  }),
  subtitle: z.string().nullable().openapi({
    description:
      "Secondary line: a person's email or a company's domain. Null for other kinds and when unknown.",
    example: null,
  }),
  updatedAt: nullableResponseTimestamp.openapi({
    description: "When the record last changed. Null for teammates.",
    example: "2026-11-30T14:05:00.000Z",
  }),
  score: z.number().openapi({
    description:
      "Relevance score; higher is better. Comparable only within one response.",
    example: 2.35,
  }),
});
type Result = z.output<typeof result>;

const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/**
 * Best first: score, then the newest update, then kind and ID. Within a kind this is the order of
 * its SQL (`bestFirst`), so a deeper page never repeats or skips a row.
 */
const compare = (a: Result, b: Result) =>
  b.score - a.score ||
  (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0) ||
  order(a.kind, b.kind) ||
  order(a.id, b.id);

const search = defineQuillsRoute({
  method: "get",
  path: "/search",
  operationId: "searchQuillsWorkspace",
  summary: "Search the workspace",
  description:
    "Searches posts, conversations, tickets, articles, changelog entries, customers, teammates and companies and returns one ranked list, sorted by score, then newest update, then kind and ID. Each kind shows only records that its own list shows the caller: a post on a board the caller cannot see, a test customer's or spam conversation and a deleted record are never found. Conversations and tickets are limited to the teams that the caller may see. A query under 2 characters finds nothing; `offset + limit` stops at 100. Requires the `read` permission.",
  action: "read",
  callerActions: true,
  query: z.object({
    q: z.string().trim().max(200).openapi({
      description:
        "Search text. Full-text matching for content kinds (web search syntax); people, teammates and companies match when a name, email or domain contains it. Under 2 characters returns no results.",
      example: "csv export",
    }),
    kind: z.enum(KINDS).optional().openapi({
      description: "Only search this kind. Omit to search every kind.",
      example: "post",
    }),
    offset: pagingNumber(0, MAX_DEPTH, 0).openapi({
      description: "Number of results to skip. Default: 0.",
      example: 0,
    }),
    limit: pagingNumber(1, 50, 20).openapi({
      description: "Maximum number of results on the page. Default: 20.",
      example: 20,
    }),
  }),
  load: async (input) => {
    const [projects, members] = await Promise.all([
      loadProjects(input),
      memberUserIds(input.workspaceId),
    ]);
    return { projects, members };
  },
  response: z.object({
    results: z
      .array(result)
      .openapi({ description: "The page of results, best first" }),
    hasMore: z.boolean().openapi({
      description:
        "Whether another page follows. Always false once offset + limit reaches 100.",
      example: true,
    }),
  }),
  responseDescription: "One page of results, best first",
  handler: async ({ db, workspaceId, actor, actions, query, loaded }) => {
    const text = query.q;
    if (text.length < MIN_LENGTH || query.offset >= MAX_DEPTH)
      return { results: [], hasMore: false };
    const allowedTeamIds = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const end = Math.min(query.offset + query.limit, MAX_DEPTH);
    const s: Search = {
      text,
      tsq: sql`websearch_to_tsquery('english', ${text})`,
      depth: end + 1,
      allowedTeamIds,
      actorPrincipalId: actor.principalId,
      ...loaded,
    };
    const merged: Result[] = [];
    // One query at a time: the scoped transaction has one connection.
    for (const kind of query.kind ? [query.kind] : KINDS)
      for (const row of await searchers[kind](db, s))
        merged.push({
          kind,
          id: row.id,
          title: row.title ?? "",
          excerpt: row.content ? searchExcerpt(row.content, text) : null,
          subtitle: row.subtitle ?? null,
          updatedAt: row.updatedAt ? new Date(row.updatedAt) : null,
          score: Number(row.score),
        });
    merged.sort(compare);
    return {
      results: merged.slice(query.offset, end),
      hasMore: merged.length > end && end < MAX_DEPTH,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...search,
);
