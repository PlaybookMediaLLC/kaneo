import {
  and,
  asc,
  desc,
  eq,
  exists,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
  type AnyColumn,
  type SQL,
} from "drizzle-orm";
import type { ChangelogCategoryId, ChangelogId, PrincipalId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  pagingNumber,
  responseTimestamp,
  z,
} from "../../../openapi";
import { principal } from "../../../database/quills/schema/auth";
import {
  changelogReactions,
  changelogReads,
  changelogScopeReads,
} from "../../../database/quills/schema/changelog-engagement";
import {
  changelogEntries,
  changelogEntryPosts,
} from "../../../database/quills/schema/changelog";
import {
  changelogCategories,
  changelogEntryCategories,
} from "../../../database/quills/schema/changelog-categories";
import { posts, postVotes } from "../../../database/quills/schema/posts";
import { postStatuses } from "../../../database/quills/schema/statuses";
import { changelogTranslations } from "../../../database/quills/schema/changelog-translations";
import { idList as queryIdList } from "../../feedback/post-filters";
import { hashToken } from "../../framework/audience";
import { defineQuillsRoute, type Database } from "../../framework/define-route";
import { language } from "../translations";
import { notFound, notTest } from "../../feedback/visibility";
import {
  httpUrl,
  postVisible,
  shownVotes,
  STAGES,
  stageOf,
  title,
  viewerFor,
  visibleBoards,
  type Customer,
  type Viewer,
} from "./viewer";

// Published changelog entries for customers (audience: "portal" and audience: "widget"). Drafts,
// scheduled and deleted entries never show. An entry or one of its categories limited to segments
// shows only to a signed-in member of one of them; the "authenticated" changelog audience hides
// every entry from a visitor without sign-in. While the portal changelog tab is off, no entry shows
// and the list is 404.

const categoryToken = z.string().trim().min(1).max(100);
const changelogCategoryIdSchema = flexibleToTypeIdSchema("changelog_category");

/** Shared query schema for optional multi-brand changelog category scoping. */
export const changelogScopeFields = {
  categoryIds: queryIdList("changelog_category"),
  categories: z
    .union([categoryToken, z.array(categoryToken).min(1).max(20)])
    .transform((value) => (Array.isArray(value) ? value : [value]))
    .optional()
    .openapi({
      description:
        "Category names (case-insensitive) or changelog_category IDs to scope the feed (1..20 items, each 1..100 chars). Pass repeated ?categories=A&categories=B to preserve commas.",
    }),
};

export type ChangelogScope =
  | { scoped: false; scopeKey: null; where: SQL }
  | {
      scoped: true;
      matchedIds: ChangelogCategoryId[];
      scopeKey: string | null;
      where: SQL;
    };

/**
 * Resolves optional `categoryIds` / `categories` query filters into matched category UUIDs and a
 * deterministic `scopeKey` for `quills.changelog_scope_reads`. Partitioning IDs vs names in
 * TypeScript prevents PostgreSQL invalid-uuid errors against the native `uuid` column.
 */
export async function resolveChangelogScope(
  db: Database,
  query: {
    categoryIds?: ChangelogCategoryId[];
    categories?: string[];
  },
): Promise<ChangelogScope> {
  const hasIds = Boolean(query.categoryIds?.length);
  const hasCats = Boolean(query.categories?.length);
  if (!hasIds && !hasCats) {
    return { scoped: false, scopeKey: null, where: sql`true` };
  }
  const parsedIds = new Set<ChangelogCategoryId>(query.categoryIds ?? []);
  const lowerNames = new Set<string>();
  for (const raw of query.categories ?? []) {
    const parsed = changelogCategoryIdSchema.safeParse(raw);
    if (parsed.success) parsedIds.add(parsed.data);
    else lowerNames.add(raw.toLowerCase());
  }
  const idList = [...parsedIds];
  const nameList = [...lowerNames];
  const conditions: SQL[] = [];
  if (idList.length) conditions.push(inArray(changelogCategories.id, idList));
  if (nameList.length)
    conditions.push(inArray(sql`lower(${changelogCategories.name})`, nameList));
  if (!conditions.length) {
    return { scoped: true, matchedIds: [], scopeKey: null, where: sql`false` };
  }
  const rows = await db
    .select({ id: changelogCategories.id })
    .from(changelogCategories)
    .where(conditions.length === 1 ? conditions[0]! : or(...conditions)!);
  const matchedIds = [...new Set(rows.map((row) => row.id))].sort();
  if (!matchedIds.length) {
    return { scoped: true, matchedIds: [], scopeKey: null, where: sql`false` };
  }
  const scopeKey = hashToken(matchedIds.join(",")).slice(0, 32);
  const where = exists(
    db
      .select({ one: sql`1` })
      .from(changelogEntryCategories)
      .where(
        and(
          eq(changelogEntryCategories.changelogEntryId, changelogEntries.id),
          inArray(changelogEntryCategories.categoryId, matchedIds),
        ),
      ),
  );
  return { scoped: true, matchedIds, scopeKey, where };
}

/** Segment list gate: [] is everyone, otherwise a signed-in member of one listed segment. */
type Gate = Pick<Viewer, "changelogPublic" | "signedIn" | "segmentIds"> & {
  tabs: Pick<Viewer["tabs"], "changelog">;
};
const segmentGate = (viewer: Gate, list: SQL | AnyColumn): SQL =>
  viewer.signedIn && viewer.segmentIds.length
    ? sql`(jsonb_array_length(${list}) = 0 or ${list} ?| ${sql.param(viewer.segmentIds)}::text[])`
    : sql`jsonb_array_length(${list}) = 0`;

export function entryVisible(viewer: Gate): SQL {
  if (!viewer.tabs.changelog || (!viewer.changelogPublic && !viewer.signedIn))
    return sql`false`;
  return and(
    isNull(changelogEntries.deletedAt),
    isNotNull(changelogEntries.publishedAt),
    lte(changelogEntries.publishedAt, sql`now()`),
    segmentGate(viewer, changelogEntries.segmentIds),
    sql`not exists (select 1 from ${changelogEntryCategories} gated_link join ${changelogCategories} gated on gated.id = gated_link.category_id
      where gated_link.changelog_entry_id = ${changelogEntries.id} and not ${segmentGate(viewer, sql.raw("gated.segment_ids"))})`,
  )!;
}

/** The date a customer sees: the display date, else the publish date. */
export const shownAt =
  sql<Date>`coalesce(${changelogEntries.displayDate}, ${changelogEntries.publishedAt})`.mapWith(
    changelogEntries.publishedAt,
  );

const entry = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  locale: z.string().nullable().openapi({
    description:
      "The language of the version that a teammate wrote for the reader's `locale` (issue #76); null for the entry's own text, the default language",
  }),
  publishedAt: responseTimestamp,
  author: z
    .object({ name: z.string(), avatarUrl: z.string().nullable() })
    .nullable(),
  categories: z.array(
    z.object({ id: z.string(), name: z.string(), color: z.string() }),
  ),
  linkedPosts: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      voteCount: z.number().optional().openapi({
        description: "Left out when the post's board hides vote counts",
      }),
      stage: z.enum(STAGES).nullable(),
    }),
  ),
  requesterCount: z.number().openapi({
    description:
      "Distinct people who voted on the linked posts that the caller may see, on boards that show vote counts",
  }),
  reactions: z.array(
    z.object({ emoji: z.string(), count: z.number(), reacted: z.boolean() }),
  ),
  unread: z.boolean().openapi({
    description:
      "Published after the caller last marked the changelog read. False without a profile.",
  }),
});

/**
 * The caller's read mark: the last time it marked the changelog (or category scope) read, else the
 * time its profile was created, so a new visitor does not see the whole history as new (RFC 0003, D9).
 */
export const readMark = (principalId: PrincipalId, scopeKey?: string | null) =>
  scopeKey
    ? sql`coalesce((select ${changelogScopeReads.lastReadAt} from ${changelogScopeReads} where ${changelogScopeReads.principalId} = ${sql.param(principalId, changelogScopeReads.principalId)} and ${changelogScopeReads.scopeKey} = ${scopeKey}), (select ${principal.createdAt} from ${principal} where ${principal.id} = ${sql.param(principalId, principal.id)}))`
    : sql`coalesce((select ${changelogReads.lastReadAt} from ${changelogReads} where ${changelogReads.principalId} = ${sql.param(principalId, changelogReads.principalId)}), (select ${principal.createdAt} from ${principal} where ${principal.id} = ${sql.param(principalId, principal.id)}))`;

/** Reaction counts per entry without test customers, and whether the caller reacted. */
export async function reactionsFor(
  db: Database,
  viewer: Viewer,
  ids: ChangelogId[],
) {
  if (!ids.length) return [];
  return db
    .select({
      entryId: changelogReactions.changelogEntryId,
      emoji: changelogReactions.emoji,
      count: sql<number>`count(*)::int`,
      reacted: viewer.principalId
        ? sql<boolean>`bool_or(${changelogReactions.principalId} = ${sql.param(viewer.principalId, changelogReactions.principalId)})`
        : sql<boolean>`false`,
    })
    .from(changelogReactions)
    .where(
      and(
        inArray(changelogReactions.changelogEntryId, ids),
        notTest(changelogReactions.principalId),
      ),
    )
    .groupBy(changelogReactions.changelogEntryId, changelogReactions.emoji)
    .orderBy(asc(changelogReactions.emoji));
}

export const reactionList = (
  counts: Awaited<ReturnType<typeof reactionsFor>>,
  id: string,
) =>
  counts
    .filter((row) => row.entryId === id)
    .map(({ emoji, count, reacted }) => ({ emoji, count, reacted }));

/** The reader's language for changelog versions: a BCP 47 tag, stored as its language. */
const readerLocale = z
  .string()
  .trim()
  .max(35)
  .regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, "Use a BCP 47 language tag")
  .transform(language)
  .optional()
  .openapi({
    description:
      "The reader's language. An entry with a version in this language returns it; others return their own text.",
  });

/** The versions of these entries in one language, by entry. */
async function versionsIn(db: Database, ids: ChangelogId[], lang?: string) {
  if (!lang || !ids.length)
    return new Map<string, { title: string; content: string }>();
  const rows = await db
    .select({
      entryId: changelogTranslations.changelogEntryId,
      title: changelogTranslations.title,
      content: changelogTranslations.content,
    })
    .from(changelogTranslations)
    .where(
      and(
        inArray(changelogTranslations.changelogEntryId, ids),
        eq(changelogTranslations.locale, lang),
      ),
    );
  return new Map(rows.map((row) => [String(row.entryId), row]));
}

async function present(
  db: Database,
  viewer: Viewer,
  where: SQL,
  page: { offset: number; limit: number },
  lang?: string,
  scopeKey?: string | null,
) {
  const rows = await db
    .select({
      id: changelogEntries.id,
      title: changelogEntries.title,
      content: changelogEntries.content,
      publishedAt: shownAt,
      authorName: principal.displayName,
      authorAvatar: principal.avatarUrl,
      unread: viewer.principalId
        ? sql<boolean>`coalesce(${changelogEntries.publishedAt} > ${readMark(viewer.principalId, scopeKey)}, false)`
        : sql<boolean>`false`,
    })
    .from(changelogEntries)
    .leftJoin(principal, eq(principal.id, changelogEntries.principalId))
    .where(and(where, entryVisible(viewer)))
    .orderBy(desc(shownAt), desc(changelogEntries.id))
    .offset(page.offset)
    .limit(page.limit + 1);
  const items = rows.slice(0, page.limit);
  const ids = items.map((row) => row.id);
  if (!ids.length) return { items: [], hasMore: false };
  const boardList = await visibleBoards(db, viewer);
  const boardIds = boardList.map((b) => b.id);
  const categories = await db
    .select({
      entryId: changelogEntryCategories.changelogEntryId,
      id: changelogCategories.id,
      name: changelogCategories.name,
      color: changelogCategories.color,
    })
    .from(changelogEntryCategories)
    .innerJoin(
      changelogCategories,
      eq(changelogCategories.id, changelogEntryCategories.categoryId),
    )
    .where(inArray(changelogEntryCategories.changelogEntryId, ids))
    .orderBy(asc(changelogCategories.position), asc(changelogCategories.id));
  const linked = await db
    .select({
      entryId: changelogEntryPosts.changelogEntryId,
      id: posts.id,
      title: posts.title,
      boardId: posts.boardId,
      voteCount: posts.voteCount,
      slug: postStatuses.slug,
      category: postStatuses.category,
    })
    .from(changelogEntryPosts)
    .innerJoin(posts, eq(posts.id, changelogEntryPosts.postId))
    .leftJoin(postStatuses, eq(postStatuses.id, posts.statusId))
    .where(
      and(
        inArray(changelogEntryPosts.changelogEntryId, ids),
        postVisible(viewer, boardIds),
      ),
    )
    .orderBy(asc(changelogEntryPosts.createdAt), asc(posts.id));
  // A board that hides its vote counts adds no requesters: the number would reveal its votes.
  const counted = boardList
    .filter((board) => board.voting.voteDisplay !== "hidden")
    .map((board) => board.id);
  const requesters = await db
    .select({
      entryId: changelogEntryPosts.changelogEntryId,
      n: sql<number>`count(distinct ${postVotes.principalId})::int`,
    })
    .from(changelogEntryPosts)
    .innerJoin(posts, eq(posts.id, changelogEntryPosts.postId))
    .innerJoin(postVotes, eq(postVotes.postId, posts.id))
    .where(
      and(
        inArray(changelogEntryPosts.changelogEntryId, ids),
        postVisible(viewer, counted),
        notTest(postVotes.principalId),
      ),
    )
    .groupBy(changelogEntryPosts.changelogEntryId);
  const reactions = await reactionsFor(db, viewer, ids);
  const versions = await versionsIn(db, ids, lang);
  return {
    items: items.map(({ authorName, authorAvatar, ...row }) => ({
      ...row,
      // The reader's language when a teammate wrote it, else the entry's own text.
      ...versions.get(String(row.id)),
      locale: versions.has(String(row.id)) ? lang! : null,
      author: authorName
        ? { name: authorName, avatarUrl: httpUrl(authorAvatar) }
        : null,
      categories: categories
        .filter((c) => c.entryId === row.id)
        .map(({ id, name, color }) => ({ id, name, color })),
      linkedPosts: linked
        .filter((p) => p.entryId === row.id)
        .map((p) => ({
          id: p.id,
          title: p.title,
          ...shownVotes(
            boardList.find((b) => b.id === p.boardId),
            p.voteCount,
          ),
          stage: stageOf(
            p.slug ? { slug: p.slug, category: p.category! } : null,
          ),
        })),
      requesterCount: requesters.find((r) => r.entryId === row.id)?.n ?? 0,
      reactions: reactionList(reactions, row.id),
    })),
    hasMore: rows.length > page.limit,
  };
}

export const listChangelog = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    signIn: audience === "widget",
    method: "get",
    path: `/${audience}/changelog`,
    operationId: `listQuills${title(audience)}Changelog`,
    summary: "List the published changelog entries that the caller may see",
    description:
      "Newest first by the shown date. content is the stored text, not sanitized HTML. With locale, an entry that has a version in the reader's language returns it.",
    action: "read",
    query: z.object({
      offset: pagingNumber(0, 1000000, 0),
      limit: pagingNumber(1, 50, 20),
      locale: readerLocale,
      ...changelogScopeFields,
    }),
    response: z.object({
      entries: z.array(entry),
      nextOffset: z.number().nullable(),
    }),
    responseDescription: "One page of entries",
    errors: { 404: "The portal changelog tab is off" },
    handler: async ({ db, caller, query }) => {
      const viewer = await viewerFor(db, audience, caller);
      if (!viewer.tabs.changelog) throw notFound("Changelog");
      const scope = await resolveChangelogScope(db, query);
      if (scope.scoped && !scope.scopeKey)
        return { entries: [], nextOffset: null };
      const page = await present(
        db,
        viewer,
        scope.where,
        query,
        query.locale,
        scope.scopeKey,
      );
      return {
        entries: page.items,
        nextOffset: page.hasMore ? query.offset + query.limit : null,
      };
    },
  });

export const getChangelogEntry = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    signIn: audience === "widget",
    method: "get",
    path: `/${audience}/changelog/{entryId}`,
    operationId: `getQuills${title(audience)}ChangelogEntry`,
    summary: "Get a published changelog entry",
    description:
      "With locale, the entry's version in the reader's language when a teammate wrote one.",
    action: "read",
    params: z.object({ entryId: flexibleToTypeIdSchema("changelog") }),
    query: z.object({ locale: readerLocale }),
    response: entry,
    responseDescription: "The entry",
    errors: {
      403: "Blocked account or no portal access",
      404: "Changelog entry not found, or the portal changelog tab is off",
    },
    handler: async ({ db, caller, params, query }) => {
      const viewer = await viewerFor(db, audience, caller);
      const [found] = (
        await present(
          db,
          viewer,
          eq(changelogEntries.id, params.entryId as ChangelogId),
          {
            offset: 0,
            limit: 1,
          },
          query.locale,
        )
      ).items;
      if (!found) throw notFound("Changelog entry");
      return found;
    },
  });

export const changelogRoutes = (audience: Customer) =>
  apiRouter()
    .openapi(...listChangelog(audience))
    .openapi(...getChangelogEntry(audience));
