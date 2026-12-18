import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lte,
  sql,
  type AnyColumn,
  type SQL,
} from "drizzle-orm";
import type { ChangelogId, PrincipalId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, pagingNumber, z } from "../../../openapi";
import { principal } from "../../../database/quills/schema/auth";
import {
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
import { defineQuillsRoute, type Database } from "../../framework/define-route";
import { notFound, notTest } from "../../feedback/visibility";
import { reactionList, reactionsFor } from "./changelog-reactions";
import { changelogScopeFields, resolveChangelogScope } from "./changelog-scope";
import {
  httpUrl,
  postVisible,
  shownVotes,
  stageOf,
  title,
  viewerFor,
  visibleBoards,
  type Customer,
  type Viewer,
} from "./viewer";
import { entry, readerLocale } from "./changelog-schema";
import { votersForLinkedPosts } from "./changelog-linked-voters";

// Published changelog entries for customers (audience: "portal" and audience: "widget"). Drafts,
// scheduled and deleted entries never show. An entry or one of its categories limited to segments
// shows only to a signed-in member of one of them; the "authenticated" changelog audience hides
// every entry from a visitor without sign-in. While the portal changelog tab is off, no entry shows
// and the list is 404.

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

/**
 * The caller's read mark: the last time it marked the changelog (or category scope) read, else the
 * time its profile was created, so a new visitor does not see the whole history as new (RFC 0003, D9).
 */
export const readMark = (principalId: PrincipalId, scopeKey?: string | null) =>
  scopeKey
    ? sql`coalesce((select ${changelogScopeReads.lastReadAt} from ${changelogScopeReads} where ${changelogScopeReads.principalId} = ${sql.param(principalId, changelogScopeReads.principalId)} and ${changelogScopeReads.scopeKey} = ${scopeKey}), (select ${principal.createdAt} from ${principal} where ${principal.id} = ${sql.param(principalId, principal.id)}))`
    : sql`coalesce((select ${changelogReads.lastReadAt} from ${changelogReads} where ${changelogReads.principalId} = ${sql.param(principalId, changelogReads.principalId)}), (select ${principal.createdAt} from ${principal} where ${principal.id} = ${sql.param(principalId, principal.id)}))`;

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

type PresentOptions = {
  where: SQL;
  page: { offset: number; limit: number };
  lang?: string;
  scopeKey?: string | null;
};

async function present(
  db: Database,
  viewer: Viewer,
  { where, page, lang, scopeKey }: PresentOptions,
) {
  const rows = await db
    .select({
      id: changelogEntries.id,
      title: changelogEntries.title,
      content: changelogEntries.content,
      featuredImageUrl: changelogEntries.featuredImageUrl,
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
  // A board that hides its vote counts adds no requesters or voter avatars: either would reveal its votes.
  const counted = boardList
    .filter((board) => board.voting.voteDisplay !== "hidden")
    .map((board) => board.id);
  const countedSet = new Set(counted);
  const countedPostIds = [
    ...new Set(
      linked.filter((p) => countedSet.has(p.boardId)).map((p) => p.id),
    ),
  ];
  const [requesters, votersByPost, reactions, versions] = await Promise.all([
    db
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
      .groupBy(changelogEntryPosts.changelogEntryId),
    votersForLinkedPosts(db, countedPostIds),
    reactionsFor(db, viewer, ids),
    versionsIn(db, ids, lang),
  ]);
  return {
    items: items.map(
      ({ authorName, authorAvatar, featuredImageUrl, ...row }) => ({
        ...row,
        // The reader's language when a teammate wrote it, else the entry's own text.
        ...versions.get(String(row.id)),
        featuredImageUrl: httpUrl(featuredImageUrl),
        locale: versions.has(String(row.id)) ? lang! : null,
        author: authorName
          ? { name: authorName, avatarUrl: httpUrl(authorAvatar) }
          : null,
        categories: categories
          .filter((c) => c.entryId === row.id)
          .map(({ id, name, color }) => ({ id, name, color })),
        linkedPosts: linked
          .filter((p) => p.entryId === row.id)
          .map((p) => {
            const board = boardList.find((b) => b.id === p.boardId);
            const votes = shownVotes(board, p.voteCount);
            const voters = countedSet.has(p.boardId)
              ? votersByPost.get(String(p.id))
              : undefined;
            return {
              id: p.id,
              title: p.title,
              ...votes,
              stage: stageOf(
                p.slug ? { slug: p.slug, category: p.category! } : null,
              ),
              ...(voters?.length ? { voters } : {}),
            };
          }),
        requesterCount: requesters.find((r) => r.entryId === row.id)?.n ?? 0,
        reactions: reactionList(reactions, row.id),
      }),
    ),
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
    description: `Lists one page of published changelog entries that the caller may see, newest first by the shown date. Drafts, scheduled and deleted entries never show; an entry or category limited to segments shows only to a signed-in member of one of them, and a changelog set to signed-in readers shows nothing without sign-in. content is the stored text, not sanitized HTML. With locale, an entry that has a version in the reader's language returns it. Offset pagination: pass nextOffset as offset. ${
      audience === "portal"
        ? "Works without sign-in; a session cookie signs the caller in. 404 while the portal is off; 403 when a private portal does not admit the caller."
        : "Send the widget session token as `Authorization: Bearer <token>`; an anonymous session works. 404 while the widget is off; on a private portal, an anonymous session gets 403."
    }`,
    action: "read",
    query: z.object({
      offset: pagingNumber(0, 1000000, 0).openapi({
        description:
          "Number of entries to skip; use nextOffset from the previous page",
        example: 0,
      }),
      limit: pagingNumber(1, 50, 20).openapi({
        description: "Maximum number of entries to return",
        example: 20,
      }),
      locale: readerLocale,
      ...changelogScopeFields,
    }),
    response: z.object({
      entries: z
        .array(entry)
        .openapi({ description: "Entries, newest shown date first" }),
      nextOffset: z.number().nullable().openapi({
        description: "offset for the next page. Null on the last page.",
        example: 20,
      }),
    }),
    responseDescription: "One page of entries",
    errors: {
      404: "The portal's changelog tab is off, or the portal or widget is off",
    },
    handler: async ({ db, caller, query }) => {
      const viewer = await viewerFor(db, audience, caller);
      if (!viewer.tabs.changelog) throw notFound("Changelog");
      const scope = await resolveChangelogScope(db, query);
      if (scope.scoped && !scope.scopeKey)
        return { entries: [], nextOffset: null };
      const page = await present(db, viewer, {
        where: scope.where,
        page: query,
        lang: query.locale,
        scopeKey: scope.scopeKey,
      });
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
    description: `Returns one published changelog entry that the caller may see, with the same visibility rules as the list. With locale, the entry's version in the reader's language when a teammate wrote one. ${
      audience === "portal"
        ? "Works without sign-in; a session cookie signs the caller in. 404 while the portal is off; 403 when a private portal does not admit the caller."
        : "Send the widget session token as `Authorization: Bearer <token>`; an anonymous session works. 404 while the widget is off; on a private portal, an anonymous session gets 403."
    }`,
    action: "read",
    params: z.object({
      entryId: flexibleToTypeIdSchema("changelog").openapi({
        description: "Changelog entry ID (TypeID or UUID)",
        example: "changelog_01m8rxmftrfzvv1waradcf35nv",
      }),
    }),
    query: z.object({ locale: readerLocale }),
    response: entry,
    responseDescription: "The entry",
    errors: {
      403: "The account is blocked or the portal's access rules do not admit the caller",
      404: "No published entry with this ID is visible to the caller, the portal's changelog tab is off, or the portal or widget is off",
    },
    handler: async ({ db, caller, params, query }) => {
      const viewer = await viewerFor(db, audience, caller);
      const [found] = (
        await present(db, viewer, {
          where: eq(changelogEntries.id, params.entryId as ChangelogId),
          page: { offset: 0, limit: 1 },
          lang: query.locale,
        })
      ).items;
      if (!found) throw notFound("Changelog entry");
      return found;
    },
  });

export const changelogRoutes = (audience: Customer) =>
  apiRouter()
    .openapi(...listChangelog(audience))
    .openapi(...getChangelogEntry(audience));
