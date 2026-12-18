import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type {
  ChangelogCategoryId,
  ChangelogId,
  PostId,
  SegmentId,
} from "@kaneo/ids";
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
import {
  changelogEntries,
  changelogEntryPosts,
} from "../../database/quills/schema/changelog";
import {
  changelogCategories,
  changelogEntryCategories,
} from "../../database/quills/schema/changelog-categories";
import { posts } from "../../database/quills/schema/posts";
import { segments } from "../../database/quills/schema/segments";
import { postStatuses } from "../../database/quills/schema/statuses";
import { hashToken } from "../framework/audience";
import {
  defineQuillsRoute,
  type AnyQuillsRoute,
} from "../framework/define-route";
import { requireAll } from "./id-sets";
import { idList as queryIdList } from "./post-filters";
import { idList, someField } from "./schemas";
import { boardVisible, loadProjects, visiblePost } from "./visibility";

type Db = Parameters<AnyQuillsRoute["handler"]>[0]["db"];
type Status = "draft" | "scheduled" | "published";

const entry = z
  .object({
    id: z.string().openapi({
      description: "Changelog entry ID",
      example: "changelog_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
    title: z.string().openapi({
      description: "Entry title",
      example: "Faster board filters",
    }),
    content: z.string().openapi({
      description: "Entry body in Markdown",
      example:
        "Filters now apply instantly, even on boards with thousands of posts.",
    }),
    status: z.enum(["draft", "scheduled", "published"]).openapi({
      description:
        "Publish state, derived from `publishedAt`. `draft`: no publish time; hidden from customers. `scheduled`: publish time in the future; goes live then. `published`: publish time now or in the past; visible to customers who can see the changelog.",
    }),
    publishedAt: nullableResponseTimestamp.openapi({
      description:
        "Publish time in ISO 8601 UTC: past for a published entry, future for a scheduled one. Null for a draft.",
      example: "2026-11-19T09:10:00.000Z",
    }),
    displayDate: nullableResponseTimestamp.openapi({
      description:
        "Date shown to readers instead of the publish date, in ISO 8601 UTC. Null when the publish date is shown.",
      example: "2026-11-15T00:00:00.000Z",
    }),
    segmentIds: z.array(z.string()).openapi({
      description:
        "IDs of the customer segments that may see the entry. Empty: everyone who can see the changelog. Otherwise only signed-in members of one of these segments.",
      example: ["segment_01jd3k8m2q5r7t9v1w3x5y7z9b"],
    }),
    viewCount: z.number().openapi({
      description: "Times customers viewed the entry",
      example: 860,
    }),
    featuredImageUrl: z.string().nullable().openapi({
      description:
        "Optional hero/cover image URL (http or https) shown on changelog cards and detail headers. Null when unset.",
      example: "https://cdn.example.com/releases/linear-sync.png",
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the entry was created, in ISO 8601 UTC",
      example: "2026-11-18T14:32:05.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "When the entry last changed, in ISO 8601 UTC",
      example: "2026-11-19T09:10:00.000Z",
    }),
    author: z
      .object({
        id: z.string().openapi({
          description: "Author's principal ID",
          example: "principal_01jd3k8m2q5r7t9v1w3x5y7z9c",
        }),
        name: z.string().openapi({
          description: "Author's display name",
          example: "Ada Park",
        }),
        avatarUrl: z.string().nullable().openapi({
          description: "Author's avatar image URL. Null when there is none.",
          example: "https://cdn.example.com/avatars/ada.png",
        }),
      })
      .nullable()
      .openapi({
        description:
          "Teammate who created the entry. Null when unknown or the author has no display name.",
      }),
    linkedPosts: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Post ID",
            example: "post_01jd3k8m2q5r7t9v1w3x5y7z9d",
          }),
          title: z.string().openapi({
            description: "Post title",
            example: "Filter posts by tag",
          }),
          voteCount: z.number().openapi({
            description: "Post's vote count",
            example: 57,
          }),
          status: z
            .object({
              name: z.string().openapi({
                description: "Status name",
                example: "Shipped",
              }),
              color: z.string().openapi({
                description: "Status color as a hex code",
                example: "#22c55e",
              }),
            })
            .nullable()
            .openapi({ description: "Post's status. Null when it has none." }),
        }),
      )
      .openapi({
        description:
          "Feedback posts the entry announces, in the order they were linked. Posts the caller cannot see are left out.",
      }),
    categories: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Changelog category ID",
            example: "changelog_category_01jd3k8m2q5r7t9v1w3x5y7z9e",
          }),
          name: z.string().openapi({
            description: "Category name",
            example: "Improvement",
          }),
          color: z.string().openapi({
            description: "Category color as a hex code",
            example: "#3b82f6",
          }),
        }),
      )
      .openapi({ description: "Categories of the entry, in category order" }),
  })
  .openapi("QuillsChangelogEntry");
const changed = entry.extend({
  publishedNow: z
    .boolean()
    .openapi({ description: "True when this request published the entry" }),
});
const fields = {
  id: changelogEntries.id,
  title: changelogEntries.title,
  content: changelogEntries.content,
  principalId: changelogEntries.principalId,
  publishedAt: changelogEntries.publishedAt,
  displayDate: changelogEntries.displayDate,
  featuredImageUrl: changelogEntries.featuredImageUrl,
  segmentIds: changelogEntries.segmentIds,
  viewCount: changelogEntries.viewCount,
  createdAt: changelogEntries.createdAt,
  updatedAt: changelogEntries.updatedAt,
};
type Row = Pick<typeof changelogEntries.$inferSelect, keyof typeof fields>;
const params = z.object({
  entryId: flexibleToTypeIdSchema("changelog").openapi({
    description: "Changelog entry ID",
    example: "changelog_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});
const date = z.iso.datetime({ offset: true }).max(64);
const publishState = z
  .discriminatedUnion("type", [
    z.object({
      type: z.literal("draft").openapi({
        description: "`draft`: keep or make the entry unpublished",
      }),
    }),
    z.object({
      type: z.literal("scheduled").openapi({
        description:
          "`scheduled`: publish the entry automatically at `publishAt`",
      }),
      publishAt: date.openapi({
        description:
          "Future publish time, ISO 8601 with a UTC offset. A time that is not in the future is rejected with 400.",
        example: "2026-12-02T15:00:00Z",
      }),
    }),
    z.object({
      type: z.literal("published").openapi({
        description:
          "`published`: publish the entry now, or at a past `publishAt`",
      }),
      publishAt: date.optional().openapi({
        description:
          "Publish time, ISO 8601 with a UTC offset. Defaults to now. A future time is rejected with 400; use `scheduled` instead.",
        example: "2026-11-19T09:10:00Z",
      }),
    }),
  ])
  .openapi({
    description:
      "Publish state to set, chosen by `type`. `draft`: unpublished. `scheduled`: published automatically at the future `publishAt`; when it goes live, the voters and status followers of its linked posts are notified. `published`: published now, or at a past `publishAt`.",
  });
const links = {
  linkedPostIds: idList("post")
    .optional()
    .openapi({
      description:
        "IDs of the feedback posts the entry announces, up to 50, each once. Replaces the linked posts that the caller can see; links to posts the caller cannot see are kept. Every ID must be a post the caller can see (404 otherwise).",
      example: ["post_01jd3k8m2q5r7t9v1w3x5y7z9d"],
    }),
  categoryIds: idList("changelog_category")
    .optional()
    .openapi({
      description:
        "IDs of the entry's changelog categories, up to 50, each once. Replaces the stored categories. Every ID must exist (404 otherwise).",
      example: ["changelog_category_01jd3k8m2q5r7t9v1w3x5y7z9e"],
    }),
  segmentIds: idList("segment")
    .optional()
    .openapi({
      description:
        "IDs of the customer segments that may see the entry, up to 50, each once. Empty: everyone who can see the changelog. Replaces the stored list. Every ID must be a segment that is not deleted (404 otherwise).",
      example: ["segment_01jd3k8m2q5r7t9v1w3x5y7z9b"],
    }),
};
const displayDateField = date.nullable().optional().openapi({
  description:
    "Date to show readers instead of the publish date, ISO 8601 with a UTC offset. Allowed only on an entry that is published now; it cannot be in the future (400). A date on the same UTC day as the publish date is stored as null. Send null to show the publish date.",
  example: "2026-11-15T00:00:00Z",
});
const featuredImageUrlField = z
  .string()
  .trim()
  .max(2048)
  .refine((val) => {
    try {
      const parsed = new URL(val);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }, "Use an http or https URL")
  .nullable()
  .optional()
  .openapi({
    description:
      "Optional hero/cover image URL (http or https) shown on changelog cards and widget release announcements. Send null to clear.",
    example: "https://cdn.example.com/releases/linear-sync.png",
  });
const notifyField = z.boolean().optional().openapi({
  description:
    "Whether publishing the entry in this request tells the voters and status followers of its linked posts that their request shipped. Defaults to true. Ignored when the request does not publish the entry. Notices are sent later by a background job, not by this request.",
});
const live = (id: ChangelogId) =>
  and(eq(changelogEntries.id, id), isNull(changelogEntries.deletedAt));
const notFound = () =>
  new HTTPException(404, { message: "Changelog entry not found" });
const bad = (message: string) => new HTTPException(400, { message });

export function statusOf(publishedAt: Date | null, now = new Date()): Status {
  if (!publishedAt) return "draft";
  return publishedAt > now ? "scheduled" : "published";
}

/** The stored publish time. A schedule is in the future; a publish time is not. */
function publishedAtOf(state: z.output<typeof publishState>): Date | null {
  const now = new Date();
  if (state.type === "draft") return null;
  const at = state.publishAt ? new Date(state.publishAt) : now;
  if (state.type === "scheduled" && at <= now)
    throw bad("A scheduled entry needs a future publish time");
  if (state.type === "published" && at > now)
    throw bad("Use a scheduled state for a future publish time");
  return at;
}

/** A display date belongs to a published entry, is not in the future and is dropped on the publish day. */
function displayDateOf(value: string | null, publishedAt: Date | null) {
  if (value === null) return null;
  const now = new Date();
  const shown = new Date(value);
  if (!publishedAt || publishedAt > now)
    throw bad("Only a published entry can have a display date");
  if (shown > now) throw bad("A display date cannot be in the future");
  return shown.toISOString().slice(0, 10) ===
    publishedAt.toISOString().slice(0, 10)
    ? null
    : shown;
}

/** Linked posts must be visible to the caller; categories and segments must exist. */
async function requireLinks(
  db: Db,
  projects: string[],
  body: {
    linkedPostIds?: PostId[];
    categoryIds?: ChangelogCategoryId[];
    segmentIds?: SegmentId[];
  },
) {
  if (body.linkedPostIds?.length)
    requireAll(
      body.linkedPostIds,
      await db
        .select({ id: posts.id })
        .from(posts)
        .where(
          and(inArray(posts.id, body.linkedPostIds), visiblePost(projects)),
        ),
      "Post",
    );
  if (body.categoryIds?.length)
    requireAll(
      body.categoryIds,
      await db
        .select({ id: changelogCategories.id })
        .from(changelogCategories)
        .where(inArray(changelogCategories.id, body.categoryIds)),
      "Category",
    );
  if (body.segmentIds?.length)
    requireAll(
      body.segmentIds,
      await db
        .select({ id: segments.id })
        .from(segments)
        .where(
          and(
            inArray(segments.id, body.segmentIds),
            isNull(segments.deletedAt),
          ),
        ),
      "Segment",
    );
}

async function replaceLinks(
  db: Db,
  id: ChangelogId,
  projects: string[],
  {
    linkedPostIds,
    categoryIds,
  }: { linkedPostIds?: PostId[]; categoryIds?: ChangelogCategoryId[] },
) {
  if (linkedPostIds) {
    // Links to posts that the caller cannot see stay: the caller can neither read nor send them.
    await db
      .delete(changelogEntryPosts)
      .where(
        and(
          eq(changelogEntryPosts.changelogEntryId, id),
          inArray(
            changelogEntryPosts.postId,
            db
              .select({ id: posts.id })
              .from(posts)
              .where(visiblePost(projects)),
          ),
        ),
      );
    if (linkedPostIds.length)
      await db
        .insert(changelogEntryPosts)
        .values(
          linkedPostIds.map((postId) => ({ changelogEntryId: id, postId })),
        );
  }
  if (categoryIds) {
    await db
      .delete(changelogEntryCategories)
      .where(eq(changelogEntryCategories.changelogEntryId, id));
    if (categoryIds.length)
      await db.insert(changelogEntryCategories).values(
        categoryIds.map((categoryId) => ({
          changelogEntryId: id,
          categoryId,
        })),
      );
  }
}

/** Author, visible linked posts and categories for each entry. */
async function withDetails(db: Db, rows: Row[], projects: string[]) {
  const ids = rows.map((row) => row.id);
  if (!ids.length) return [];
  const authorIds = [
    ...new Set(
      rows.flatMap((row) => (row.principalId ? [row.principalId] : [])),
    ),
  ];
  const authors = authorIds.length
    ? await db
        .select({
          id: principal.id,
          name: principal.displayName,
          avatarUrl: principal.avatarUrl,
        })
        .from(principal)
        .where(inArray(principal.id, authorIds))
    : [];
  const linked = await db
    .select({
      entryId: changelogEntryPosts.changelogEntryId,
      id: posts.id,
      title: posts.title,
      voteCount: posts.voteCount,
      statusName: postStatuses.name,
      statusColor: postStatuses.color,
    })
    .from(changelogEntryPosts)
    .innerJoin(posts, eq(posts.id, changelogEntryPosts.postId))
    .leftJoin(postStatuses, eq(postStatuses.id, posts.statusId))
    .where(
      and(
        inArray(changelogEntryPosts.changelogEntryId, ids),
        visiblePost(projects),
      ),
    )
    .orderBy(asc(changelogEntryPosts.createdAt), asc(posts.id));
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
  return rows.map(({ principalId, ...row }) => {
    const author = authors.find((a) => a.id === principalId);
    const safeCover = (() => {
      if (!row.featuredImageUrl) return null;
      try {
        const u = new URL(row.featuredImageUrl);
        return u.protocol === "http:" || u.protocol === "https:"
          ? u.toString()
          : null;
      } catch {
        return null;
      }
    })();
    return {
      ...row,
      featuredImageUrl: safeCover,
      status: statusOf(row.publishedAt),
      author: author?.name
        ? { id: author.id, name: author.name, avatarUrl: author.avatarUrl }
        : null,
      linkedPosts: linked
        .filter((post) => post.entryId === row.id)
        .map((post) => ({
          id: post.id,
          title: post.title,
          voteCount: post.voteCount,
          status:
            post.statusName && post.statusColor
              ? { name: post.statusName, color: post.statusColor }
              : null,
        })),
      categories: categories
        .filter((category) => category.entryId === row.id)
        .map(({ id, name, color }) => ({ id, name, color })),
    };
  });
}

async function entryById(db: Db, id: ChangelogId, projects: string[]) {
  const [row] = await db.select(fields).from(changelogEntries).where(live(id));
  if (!row) throw notFound();
  return (await withDetails(db, [row], projects))[0]!;
}

/** `changelog.published` carries the subscriber notification for the P4 mail handler. */
const changeEvent =
  (otherwise: "changelog.created" | "changelog.updated") =>
  (
    { body }: { body: { notify?: boolean } },
    result: { id: string; publishedNow: boolean; replayed?: boolean },
  ) => {
    if (result.replayed) return false as const;
    const payload: Record<string, string> = result.publishedNow
      ? { notify: String(body.notify ?? true) }
      : {};
    return {
      type: result.publishedNow ? ("changelog.published" as const) : otherwise,
      entityType: "changelog" as const,
      entityId: result.id,
      payload,
    };
  };

function changelogCreateHash(input: {
  title: string;
  content: string;
  publishState: z.output<typeof publishState>;
  displayDate?: string | null;
  featuredImageUrl?: string | null;
  notify?: boolean;
  linkedPostIds?: PostId[];
  categoryIds?: ChangelogCategoryId[];
  segmentIds?: SegmentId[];
}) {
  return hashToken(
    JSON.stringify({
      title: input.title,
      content: input.content,
      publishState: input.publishState,
      displayDate: input.displayDate ?? null,
      featuredImageUrl: input.featuredImageUrl ?? null,
      notify: input.notify ?? null,
      linkedPostIds: [...new Set(input.linkedPostIds ?? [])].sort(),
      categoryIds: [...new Set(input.categoryIds ?? [])].sort(),
      segmentIds: [...new Set(input.segmentIds ?? [])].sort(),
    }),
  );
}

/** The entry that an earlier request created with this idempotency key, else undefined. */
async function replayCreate(
  db: Db,
  projects: string[],
  key: string | undefined,
  payloadHash: string | null,
) {
  if (!key) return undefined;
  const [earlier] = await db
    .select({
      id: changelogEntries.id,
      deletedAt: changelogEntries.deletedAt,
      idempotencyHash: changelogEntries.idempotencyHash,
    })
    .from(changelogEntries)
    .where(eq(changelogEntries.idempotencyKey, key))
    .limit(1);
  if (!earlier) return undefined;
  if (earlier.idempotencyHash && earlier.idempotencyHash !== payloadHash) {
    throw new HTTPException(409, {
      message: "Idempotency key already used with different payload",
    });
  }
  if (earlier.deletedAt) {
    throw new HTTPException(409, {
      message: "Idempotency key belongs to a deleted changelog entry",
    });
  }
  const existing = await entryById(db, earlier.id, projects);
  return { ...existing, publishedNow: false, replayed: true };
}

type PostDiff = { addLinkedPostIds?: PostId[]; removeLinkedPostIds?: PostId[] };

/** Posts added or removed one by one must be visible to the caller. */
async function requireDiffPosts(
  db: Db,
  projects: string[],
  { addLinkedPostIds, removeLinkedPostIds }: PostDiff,
) {
  const diffPostIds = [
    ...new Set([...(addLinkedPostIds ?? []), ...(removeLinkedPostIds ?? [])]),
  ];
  if (!diffPostIds.length) return;
  requireAll(
    diffPostIds,
    await db
      .select({ id: posts.id })
      .from(posts)
      .where(and(inArray(posts.id, diffPostIds), visiblePost(projects))),
    "Post",
  );
}

async function applyPostDiff(
  db: Db,
  id: ChangelogId,
  { addLinkedPostIds, removeLinkedPostIds }: PostDiff,
) {
  if (removeLinkedPostIds?.length) {
    await db
      .delete(changelogEntryPosts)
      .where(
        and(
          eq(changelogEntryPosts.changelogEntryId, id),
          inArray(changelogEntryPosts.postId, removeLinkedPostIds),
        ),
      );
  }
  if (addLinkedPostIds?.length) {
    await db
      .insert(changelogEntryPosts)
      .values(
        addLinkedPostIds.map((postId) => ({ changelogEntryId: id, postId })),
      )
      .onConflictDoNothing();
  }
}

/** Help-center articles linked to a shipped entry or its posts get flagged for review. */
async function flagLinkedArticles(
  db: Db,
  entry: { id: string; title: string },
  postIds: string[],
) {
  const { flagLinkedArticlesOnChangelogPublish } =
    await import("../content/help-center/freshness");
  await flagLinkedArticlesOnChangelogPublish(
    db,
    entry.id,
    entry.title,
    postIds,
  );
}

const listChangelog = defineQuillsRoute({
  method: "get",
  path: "/changelog",
  operationId: "listQuillsChangelog",
  summary: "List changelog entries, drafts included",
  description:
    "Lists changelog entries that are not deleted, including drafts and scheduled entries, sorted by creation time (then ID) and paged with a cursor. Linked posts the caller cannot see are left out of each entry. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    status: z
      .enum(["draft", "scheduled", "published", "all"])
      .default("all")
      .openapi({
        description:
          "Publish state to list. `draft`: no publish time. `scheduled`: publish time in the future. `published`: publish time now or past. `all`: every state.",
      }),
    sort: z.enum(["newest", "oldest"]).default("newest").openapi({
      description:
        "Order by creation time. `newest`: most recently created first. `oldest`: oldest first.",
    }),
    categoryIds: queryIdList("changelog_category"),
    search: z.string().trim().min(1).max(200).optional().openapi({
      description:
        "English full-text search over title and body. Supports web search syntax: quoted phrases, `or` and `-` to exclude a word.",
      example: "dark mode",
    }),
    cursor: flexibleToTypeIdSchema("changelog").optional().openapi({
      description:
        "The previous page's `nextCursor`, to get the entries after it. Keep the same `status`, `sort` and `search`.",
      example: "changelog_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
    limit: z.coerce.number().int().min(1).max(100).default(20).openapi({
      description: "Maximum number of entries to return",
      example: 20,
    }),
  }),
  load: loadProjects,
  response: z.object({
    entries: z.array(entry).openapi({ description: "One page of entries" }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Cursor for the next page: the ID of the last entry. Null on the last page.",
      example: "changelog_01jd3k8m2q5r7t9v1w3x5y7z9f",
    }),
    hasMore: z.boolean().openapi({
      description: "True when more entries follow this page",
    }),
  }),
  responseDescription: "One page of entries",
  handler: async ({ db, query, loaded }) => {
    const now = new Date();
    const oldest = query.sort === "oldest";
    const after = oldest ? gt : lt;
    const conditions: (SQL | undefined)[] = [
      isNull(changelogEntries.deletedAt),
    ];
    if (query.categoryIds?.length)
      conditions.push(
        sql`exists (select 1 from ${changelogEntryCategories} where ${and(eq(changelogEntryCategories.changelogEntryId, changelogEntries.id), inArray(changelogEntryCategories.categoryId, query.categoryIds))})`,
      );
    if (query.search)
      conditions.push(
        sql`to_tsvector('english', coalesce(${changelogEntries.title}, '') || ' ' || coalesce(${changelogEntries.content}, '')) @@ websearch_to_tsquery('english', ${query.search})`,
      );
    if (query.status === "draft")
      conditions.push(isNull(changelogEntries.publishedAt));
    if (query.status === "scheduled")
      conditions.push(gt(changelogEntries.publishedAt, now));
    if (query.status === "published")
      conditions.push(
        isNotNull(changelogEntries.publishedAt),
        lte(changelogEntries.publishedAt, now),
      );
    if (query.cursor) {
      // Compared in SQL: a JS Date drops the stored microseconds and would repeat or skip rows.
      const anchor = db
        .select({ createdAt: changelogEntries.createdAt })
        .from(changelogEntries)
        .where(eq(changelogEntries.id, query.cursor));
      conditions.push(
        or(
          after(changelogEntries.createdAt, anchor),
          and(
            eq(changelogEntries.createdAt, anchor),
            after(changelogEntries.id, query.cursor),
          ),
        ),
      );
    }
    const direction = oldest ? asc : desc;
    const rows = await db
      .select(fields)
      .from(changelogEntries)
      .where(and(...conditions))
      .orderBy(
        direction(changelogEntries.createdAt),
        direction(changelogEntries.id),
      )
      .limit(query.limit + 1);
    const items = rows.slice(0, query.limit);
    const hasMore = rows.length > query.limit;
    return {
      entries: await withDetails(db, items, loaded),
      nextCursor: hasMore ? items[items.length - 1]!.id : null,
      hasMore,
    };
  },
});

const getEntry = defineQuillsRoute({
  method: "get",
  path: "/changelog/{entryId}",
  operationId: "getQuillsChangelogEntry",
  summary: "Get a changelog entry, drafts included",
  description:
    "Returns one changelog entry in any publish state. Linked posts the caller cannot see are left out. Requires the `quills:read` permission.",
  action: "read",
  params,
  load: loadProjects,
  response: entry,
  responseDescription: "The entry",
  errors: { 404: "No changelog entry with this ID, or it was deleted" },
  handler: ({ db, params, loaded }) => entryById(db, params.entryId, loaded),
});

const createEntry = defineQuillsRoute({
  method: "post",
  path: "/changelog",
  operationId: "createQuillsChangelogEntry",
  summary: "Create a changelog entry",
  description: [
    "Creates a changelog entry as a draft, scheduled for later, or published, with the caller as author. Requires the `quills:create` permission.",
    "Records a `changelog.created` event, or `changelog.published` when the entry is published now. On `changelog.published`, a background job tells the voters and status followers of the linked posts that their request shipped, unless `notify` is false; this request sends no mail itself. Publishing also flags help center articles linked to the entry or its posts for a freshness review.",
    "Answers 400 for a scheduled time that is not in the future, a published time in the future, or a display date on an entry that is not published or in the future.",
    "Send `idempotencyKey`, or an `Idempotency-Key` header, to make retries safe: a repeat with the same key and body returns the entry created first, and the same key with a different body answers 409.",
  ].join("\n\n"),
  action: "create",
  body: z.object({
    title: z.string().trim().min(1).max(200).openapi({
      description: "Entry title. Leading and trailing spaces are trimmed.",
      example: "Faster board filters",
    }),
    content: z.string().trim().min(1).max(100000).openapi({
      description: "Entry body in Markdown, up to 100,000 characters",
      example:
        "Filters now apply instantly, even on boards with thousands of posts.",
    }),
    publishState,
    displayDate: displayDateField,
    featuredImageUrl: featuredImageUrlField,
    notify: notifyField,
    idempotencyKey: z.string().trim().min(8).max(100).optional().openapi({
      description:
        "Key that makes the request safe to retry, 8 to 100 characters. The `Idempotency-Key` header works too.",
      example: "release-v2.14.0",
    }),
    ...links,
  }),
  load: loadProjects,
  response: changed.extend({
    replayed: z.boolean().optional().openapi({
      description:
        "True when an earlier entry was returned for the same idempotency key",
    }),
  }),
  responseDescription: "The created entry",
  errors: {
    404: "A linked post, category or segment was not found or is not visible to the caller",
    409: "Idempotency key already used with different payload",
  },
  event: changeEvent("changelog.created"),
  handler: async ({ db, actor, body, loaded }) => {
    const key = body.idempotencyKey;
    const payloadHash = key ? changelogCreateHash(body) : null;
    const replay = () => replayCreate(db, loaded, key, payloadHash);

    const earlier = await replay();
    if (earlier) return earlier;

    const publishedAt = publishedAtOf(body.publishState);
    const displayDate = displayDateOf(body.displayDate ?? null, publishedAt);

    await requireLinks(db, loaded, body);
    const [row] = await db
      .insert(changelogEntries)
      .values({
        title: body.title,
        content: body.content,
        principalId: actor.principalId,
        publishedAt,
        displayDate,
        featuredImageUrl: body.featuredImageUrl ?? null,
        segmentIds: body.segmentIds ?? [],
        idempotencyKey: key ?? null,
        idempotencyHash: payloadHash,
      })
      .onConflictDoNothing()
      .returning({ id: changelogEntries.id });
    if (!row) {
      const raced = await replay();
      if (raced) return raced;
      throw new HTTPException(409, {
        message: "Idempotency key already used",
      });
    }
    await replaceLinks(db, row.id, loaded, body);
    const created = await entryById(db, row.id, loaded);
    const publishedNow = created.status === "published";
    if (publishedNow)
      await flagLinkedArticles(
        db,
        created,
        created.linkedPosts.map((p) => p.id),
      );
    return { ...created, publishedNow };
  },
});

const updateEntry = defineQuillsRoute({
  method: "patch",
  path: "/changelog/{entryId}",
  operationId: "updateQuillsChangelogEntry",
  summary: "Update a changelog entry and its publish state",
  description: [
    "Changes the fields that are sent and leaves the others as they are; send at least one. A list replaces the stored set, but links to posts the caller cannot see are kept. Changing `content` drops any imported rich-text version of the body. Requires the `quills:update` permission.",
    "Records a `changelog.updated` event, or `changelog.published` when `publishState` publishes an entry that was not published before. On `changelog.published`, a background job tells the voters and status followers of the linked posts that their request shipped, unless `notify` is false, and help center articles linked to the entry or its posts are flagged for a freshness review.",
    "Answers 400 for a scheduled time that is not in the future, a published time in the future, or a display date on an entry that is not published or in the future.",
    "To change links without resending the whole list, send `addLinkedPostIds` and `removeLinkedPostIds` instead of `linkedPostIds`; the two can't name the same post, and neither can be combined with `linkedPostIds` (400).",
  ].join("\n\n"),
  action: "update",
  params,
  body: z
    .object({
      title: z.string().trim().min(1).max(200).optional().openapi({
        description: "New title. Leading and trailing spaces are trimmed.",
        example: "Faster board filters",
      }),
      content: z.string().trim().min(1).max(100000).optional().openapi({
        description: "New Markdown body, up to 100,000 characters",
        example:
          "Filters now apply instantly, even on boards with thousands of posts.",
      }),
      publishState: publishState.optional(),
      displayDate: displayDateField,
      featuredImageUrl: featuredImageUrlField,
      notify: notifyField,
      addLinkedPostIds: idList("post")
        .min(1)
        .optional()
        .openapi({
          description:
            "Posts to link, keeping the existing links. Can't be combined with `linkedPostIds`.",
          example: ["post_01jd3k8m2q5r7t9v1w3x5y7z9b"],
        }),
      removeLinkedPostIds: idList("post")
        .min(1)
        .optional()
        .openapi({
          description:
            "Posts to unlink, keeping the other links. Can't be combined with `linkedPostIds`.",
          example: ["post_01jd3k8m2q5r7t9v1w3x5y7z9c"],
        }),
      ...links,
    })
    .refine(someField, "Change at least one field")
    .refine(
      (b) =>
        b.linkedPostIds === undefined ||
        (b.addLinkedPostIds === undefined &&
          b.removeLinkedPostIds === undefined),
      "Cannot combine linkedPostIds with addLinkedPostIds or removeLinkedPostIds",
    )
    .refine((b) => {
      if (!b.addLinkedPostIds?.length || !b.removeLinkedPostIds?.length)
        return true;
      const removeSet = new Set(b.removeLinkedPostIds);
      return !b.addLinkedPostIds.some((id) => removeSet.has(id));
    }, "addLinkedPostIds and removeLinkedPostIds cannot overlap"),
  load: loadProjects,
  response: changed,
  responseDescription: "The updated entry",
  errors: {
    404: "No changelog entry with this ID, or it was deleted; or a linked post, category or segment was not found or is not visible to the caller",
  },
  event: changeEvent("changelog.updated"),
  handler: async ({ db, params: { entryId }, body, loaded }) => {
    const [current] = await db
      .select({ publishedAt: changelogEntries.publishedAt })
      .from(changelogEntries)
      .where(live(entryId))
      .for("update");
    if (!current) throw notFound();
    const publishedAt = body.publishState
      ? publishedAtOf(body.publishState)
      : current.publishedAt;
    const displayDate =
      body.displayDate === undefined
        ? undefined
        : displayDateOf(body.displayDate, publishedAt);
    await requireLinks(db, loaded, body);
    await requireDiffPosts(db, loaded, body);
    await db
      .update(changelogEntries)
      .set({
        title: body.title,
        content: body.content,
        // An imported rich body would otherwise outlive the new text.
        contentJson: body.content === undefined ? undefined : null,
        publishedAt: body.publishState ? publishedAt : undefined,
        displayDate,
        featuredImageUrl: body.featuredImageUrl,
        segmentIds: body.segmentIds,
        updatedAt: new Date(),
      })
      .where(live(entryId));
    await replaceLinks(db, entryId, loaded, body);
    await applyPostDiff(db, entryId, body);
    const updated = await entryById(db, entryId, loaded);
    const publishedNow =
      body.publishState !== undefined &&
      updated.status === "published" &&
      statusOf(current.publishedAt) !== "published";
    const { addLinkedPostIds } = body;
    if (
      publishedNow ||
      (updated.status === "published" && addLinkedPostIds?.length)
    )
      await flagLinkedArticles(
        db,
        updated,
        publishedNow ? updated.linkedPosts.map((p) => p.id) : addLinkedPostIds!,
      );
    return {
      ...updated,
      publishedNow,
    };
  },
});

// Soft delete keeps publishedAt, so public cursors still have an anchor.
const deleteEntry = defineQuillsRoute({
  method: "delete",
  path: "/changelog/{entryId}",
  operationId: "deleteQuillsChangelogEntry",
  summary: "Delete a changelog entry",
  description:
    "Soft-deletes a changelog entry: it disappears from every list and from customers, and its publish time is kept. Deleting an entry that is already deleted answers 404. Requires the `quills:delete` permission. Records a `changelog.deleted` event.",
  action: "delete",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted entry",
      example: "changelog_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
  }),
  responseDescription: "The deleted entry",
  errors: { 404: "No changelog entry with this ID, or it was already deleted" },
  event: ({ params }) => ({
    type: "changelog.deleted",
    entityType: "changelog",
    entityId: params.entryId,
  }),
  handler: async ({ db, params }) => {
    const [row] = await db
      .update(changelogEntries)
      .set({ deletedAt: new Date() })
      .where(live(params.entryId))
      .returning({ id: changelogEntries.id });
    if (!row) throw notFound();
    return row;
  },
});

const searchShippedPosts = defineQuillsRoute({
  method: "get",
  path: "/changelog/shipped-posts",
  operationId: "searchQuillsShippedPosts",
  summary: "Search shipped posts to link to a changelog entry",
  description:
    "Searches posts whose status is in the `complete` category, for linking to a changelog entry. Only posts the caller can see are returned, most votes first, then newest first. There is no paging. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    query: z.string().trim().min(1).max(200).optional().openapi({
      description:
        "Text the post title must contain, case-insensitive. Omit it to list all shipped posts.",
      example: "export",
    }),
    boardId: flexibleToTypeIdSchema("board").optional().openapi({
      description:
        "Only posts on this board. The caller must be able to see it.",
      example: "board_01jd3k8m2q5r7t9v1w3x5y7z9b",
    }),
    limit: z.coerce.number().int().min(1).max(50).default(20).openapi({
      description: "Maximum number of posts to return",
      example: 20,
    }),
  }),
  load: loadProjects,
  response: z.object({
    posts: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Post ID",
            example: "post_01jd3k8m2q5r7t9v1w3x5y7z9d",
          }),
          title: z.string().openapi({
            description: "Post title",
            example: "Export boards to CSV",
          }),
          voteCount: z.number().openapi({
            description: "Post's vote count",
            example: 42,
          }),
          boardSlug: z.string().openapi({
            description: "URL slug of the post's board",
            example: "feature-requests",
          }),
          authorName: z.string().nullable().openapi({
            description:
              "Display name of the post's author. Null when the author is unknown or has no name.",
            example: "Sam Rivera",
          }),
          createdAt: responseTimestamp.openapi({
            description: "When the post was created, in ISO 8601 UTC",
            example: "2026-10-02T11:00:00.000Z",
          }),
        }),
      )
      .openapi({ description: "Matching shipped posts, most votes first" }),
  }),
  responseDescription: "Matching shipped posts",
  errors: { 404: "No board with this ID that the caller can see" },
  handler: async ({ db, query, loaded }) => {
    if (query.boardId) {
      const [board] = await db
        .select({ id: boards.id })
        .from(boards)
        .where(and(eq(boards.id, query.boardId), boardVisible(loaded)));
      if (!board) throw new HTTPException(404, { message: "Board not found" });
    }
    return {
      posts: await db
        .select({
          id: posts.id,
          title: posts.title,
          voteCount: posts.voteCount,
          boardSlug: boards.slug,
          authorName: principal.displayName,
          createdAt: posts.createdAt,
        })
        .from(posts)
        .innerJoin(boards, eq(boards.id, posts.boardId))
        .innerJoin(postStatuses, eq(postStatuses.id, posts.statusId))
        .leftJoin(principal, eq(principal.id, posts.principalId))
        .where(
          and(
            eq(postStatuses.category, "complete"),
            visiblePost(loaded),
            query.boardId ? eq(posts.boardId, query.boardId) : undefined,
            query.query
              ? sql`${posts.title} ilike ${`%${query.query}%`}`
              : undefined,
          ),
        )
        .orderBy(desc(posts.voteCount), desc(posts.createdAt), asc(posts.id))
        .limit(query.limit),
    };
  },
});

// Static paths first: /changelog/{entryId} would otherwise match them.
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...searchShippedPosts)
  .openapi(...listChangelog)
  .openapi(...getEntry)
  .openapi(...createEntry)
  .openapi(...updateEntry)
  .openapi(...deleteEntry);
