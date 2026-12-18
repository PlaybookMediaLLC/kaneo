import {
  and,
  asc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../../openapi";
import { principal } from "../../../database/quills/schema/auth";
import {
  helpCenterArticles,
  kbArticleLinks,
} from "../../../database/quills/schema/kb";
import { defineQuillsRoute, type Database } from "../../framework/define-route";

const articleParams = z.object({
  articleId: flexibleToTypeIdSchema("article").openapi({
    description: "Article ID: an `article_` TypeID or its UUID",
    example: "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
  }),
});

const STALE_REASONS = [
  "manual",
  "review_overdue",
  "unhelpful_spike",
  "changelog_published",
  "product_change",
] as const;

const linkInputSchema = z.object({
  targetKind: z.enum(["changelog", "post", "url"]).openapi({
    description:
      "What the article documents. `changelog`: a changelog entry; publishing it flags the article as stale. `post`: a feedback post; publishing a changelog entry that links the post flags the article as stale. `url`: an external http or https page, kept for reference.",
  }),
  targetId: z.string().trim().min(1).max(500).openapi({
    description:
      "The linked target: a changelog entry ID, a post ID, or an absolute http(s) URL, up to 500 characters",
    example: "changelog_01jd3y2z4a6b8c0d2e4f6g8h0j",
  }),
});

const linkViewSchema = linkInputSchema.extend({
  id: z.string().openapi({
    description: "ID of the link",
    example: "7d0f6a2e-4b1c-4e8a-9f3d-2c5b8e1a7f60",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the link was saved",
    example: "2026-11-18T14:32:05.000Z",
  }),
});

const freshnessArticleSchema = z.object({
  id: z.string().openapi({
    description: "Article ID",
    example: "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
  }),
  slug: z.string().openapi({
    description: "URL slug of the article",
    example: "reset-your-password",
  }),
  title: z.string().openapi({
    description: "Title in the default locale",
    example: "Reset your password",
  }),
  ownerId: z.string().nullable().openapi({
    description:
      "Principal ID of the teammate responsible for keeping the article current; null when unassigned",
    example: "principal_01jd3v5w7x9y1z3a5b7c9d1e3f",
  }),
  ownerName: z.string().nullable().openapi({
    description: "Display name of the owner; null when unassigned",
    example: "Ada Park",
  }),
  reviewBy: nullableResponseTimestamp.openapi({
    description:
      "When the article is due for review; null when no review is scheduled. A background sweep flags the article as stale (`review_overdue`) once this passes.",
    example: "2027-02-16T14:32:05.000Z",
  }),
  lastReviewedAt: nullableResponseTimestamp.openapi({
    description:
      "When a teammate last marked the article as reviewed; null if never",
    example: "2026-11-18T14:32:05.000Z",
  }),
  staleReason: z.string().nullable().openapi({
    description:
      "Why the article is flagged as stale; null when not flagged. `manual`: a teammate's judgment. `product_change`: the product changed. `review_overdue`: the review date passed. `unhelpful_spike`: at least 40% of at least 5 votes since the last review were not helpful. `changelog_published`: a linked changelog entry, or one linking a linked post, was published. The automatic checks set the last three; a teammate can set any of them.",
    example: "review_overdue",
  }),
  staleDetails: z.string().nullable().openapi({
    description: "Free-text detail about the stale flag; null when none",
    example: "Scheduled review date passed",
  }),
  staleFlaggedAt: nullableResponseTimestamp.openapi({
    description:
      "When the article was flagged as stale; null when not flagged. A flagged article is left out of AI answer sources until it is marked reviewed.",
    example: "2026-11-25T03:00:00.000Z",
  }),
  helpfulCount: z.number().openapi({
    description: 'Number of current "helpful" votes',
    example: 27,
  }),
  notHelpfulCount: z.number().openapi({
    description: 'Number of current "not helpful" votes',
    example: 3,
  }),
  links: z.array(linkViewSchema).openapi({
    description: "Changelog entries, posts and URLs the article documents",
  }),
});

async function loadArticleFreshness(db: Database, articleIds: string[]) {
  if (!articleIds.length) return [];
  const rows = await db
    .select({
      id: helpCenterArticles.id,
      slug: helpCenterArticles.slug,
      title: helpCenterArticles.title,
      ownerId: helpCenterArticles.ownerId,
      ownerName: principal.displayName,
      reviewBy: helpCenterArticles.reviewBy,
      lastReviewedAt: helpCenterArticles.lastReviewedAt,
      staleReason: helpCenterArticles.staleReason,
      staleDetails: helpCenterArticles.staleDetails,
      staleFlaggedAt: helpCenterArticles.staleFlaggedAt,
      helpfulCount: helpCenterArticles.helpfulCount,
      notHelpfulCount: helpCenterArticles.notHelpfulCount,
    })
    .from(helpCenterArticles)
    .leftJoin(principal, eq(principal.id, helpCenterArticles.ownerId))
    .where(
      and(
        inArray(helpCenterArticles.id, articleIds as never[]),
        isNull(helpCenterArticles.deletedAt),
      ),
    );
  const links = await db
    .select({
      id: kbArticleLinks.id,
      articleId: kbArticleLinks.articleId,
      targetKind: kbArticleLinks.targetKind,
      targetId: kbArticleLinks.targetId,
      createdAt: kbArticleLinks.createdAt,
    })
    .from(kbArticleLinks)
    .where(inArray(kbArticleLinks.articleId, articleIds as never[]));
  const byArticle = new Map<string, typeof links>();
  for (const link of links) {
    const bucket = byArticle.get(link.articleId) ?? [];
    bucket.push(link);
    byArticle.set(link.articleId, bucket);
  }
  const byId = new Map(
    rows.map((row) => [
      row.id,
      {
        ...row,
        links: (byArticle.get(row.id) ?? []).map((link) => ({
          id: link.id,
          targetKind: link.targetKind,
          targetId: link.targetId,
          createdAt: link.createdAt,
        })),
      },
    ]),
  );
  return articleIds
    .map((id) => byId.get(id as never))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
}

/**
 * Flags KB articles as stale when a linked changelog entry or post is published (#314).
 * Never overwrites an existing stale flag.
 */
const CHANGELOG_STOPWORDS = new Set([
  "added",
  "updated",
  "fixed",
  "improved",
  "release",
  "version",
  "support",
  "feature",
  "changes",
  "changelog",
  "update",
  "new",
  "with",
  "from",
  "that",
  "this",
  "your",
  "into",
  "more",
]);

function significantFeatureTerms(title: string): string[] {
  return [
    ...new Set(
      title
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 5 && !CHANGELOG_STOPWORDS.has(w)),
    ),
  ].slice(0, 6);
}

async function findFeatureTitleMatchedArticles(
  db: Database,
  changelogTitle: string,
): Promise<string[]> {
  const terms = significantFeatureTerms(changelogTitle);
  if (terms.length === 0) return [];
  const candidates = await db
    .select({ id: helpCenterArticles.id, title: helpCenterArticles.title })
    .from(helpCenterArticles)
    .where(
      and(
        isNotNull(helpCenterArticles.publishedAt),
        isNull(helpCenterArticles.deletedAt),
        isNull(helpCenterArticles.staleFlaggedAt),
      ),
    )
    .limit(200);
  const minMatches = terms.length >= 2 ? 2 : 1;
  return candidates
    .filter((art) => {
      const lower = art.title.toLowerCase();
      return terms.filter((term) => lower.includes(term)).length >= minMatches;
    })
    .map((art) => art.id);
}

export async function flagLinkedArticlesOnChangelogPublish(
  db: Database,
  changelogId: string,
  changelogTitle: string,
  linkedPostIds: readonly string[],
) {
  const conditions = [
    and(
      eq(kbArticleLinks.targetKind, "changelog"),
      eq(kbArticleLinks.targetId, changelogId),
    ),
  ];
  if (linkedPostIds.length) {
    conditions.push(
      and(
        eq(kbArticleLinks.targetKind, "post"),
        inArray(kbArticleLinks.targetId, [...linkedPostIds]),
      ),
    );
  }
  const linked = await db
    .select({ articleId: kbArticleLinks.articleId })
    .from(kbArticleLinks)
    .where(or(...conditions));
  const titleMatched = await findFeatureTitleMatchedArticles(
    db,
    changelogTitle,
  );
  const ids = new Set<string>([
    ...linked.map((row) => row.articleId),
    ...titleMatched,
  ]);
  if (!ids.size) return 0;
  const updated = await db
    .update(helpCenterArticles)
    .set({
      staleReason: "changelog_published",
      staleDetails: `Linked changelog published: ${changelogTitle.slice(0, 180)}`,
      staleFlaggedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(
        inArray(helpCenterArticles.id, [...ids] as never[]),
        isNull(helpCenterArticles.deletedAt),
        isNull(helpCenterArticles.staleFlaggedAt),
      ),
    )
    .returning({ id: helpCenterArticles.id });
  return updated.length;
}

const reviewQueue = defineQuillsRoute({
  method: "get",
  path: "/help-center/review-queue",
  operationId: "listQuillsHelpCenterReviewQueue",
  summary: "List stale and overdue help-center articles needing review",
  description:
    "Lists live articles in any publish state that are flagged as stale or whose `reviewBy` date has passed, up to `limit`. Flagged articles come first, oldest flag first, then the others by review date, earliest first. There is no paging. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    ownerId: flexibleToTypeIdSchema("principal").optional().openapi({
      description: "Only articles owned by this teammate principal",
      example: "principal_01jd3v5w7x9y1z3a5b7c9d1e3f",
    }),
    includeAll: z
      .preprocess(
        (v) =>
          v === "true" || v === "1" || v === true
            ? true
            : v === "false" || v === "0" || v === false
              ? false
              : v,
        z.boolean(),
      )
      .default(false)
      .openapi({
        description:
          "`true` or `1`: every live article, not only stale or overdue ones. Default `false`.",
      }),
    limit: pagingNumber(1, 100, 50).openapi({
      description: "Maximum number of articles to return",
      example: 50,
    }),
  }),
  response: z.object({
    items: z.array(freshnessArticleSchema).openapi({
      description: "Articles needing review, in queue order",
    }),
  }),
  responseDescription: "Articles in the freshness review queue",
  handler: async ({ db, query }) => {
    const rows = await db
      .select({ id: helpCenterArticles.id })
      .from(helpCenterArticles)
      .where(
        and(
          isNull(helpCenterArticles.deletedAt),
          query.ownerId
            ? eq(helpCenterArticles.ownerId, query.ownerId)
            : undefined,
          query.includeAll
            ? undefined
            : or(
                isNotNull(helpCenterArticles.staleFlaggedAt),
                and(
                  isNotNull(helpCenterArticles.reviewBy),
                  lte(helpCenterArticles.reviewBy, sql`now()`),
                ),
              ),
        ),
      )
      .orderBy(
        asc(helpCenterArticles.staleFlaggedAt),
        asc(helpCenterArticles.reviewBy),
        asc(helpCenterArticles.id),
      )
      .limit(query.limit);
    return {
      items: await loadArticleFreshness(
        db,
        rows.map((r) => r.id),
      ),
    };
  },
});

const updateFreshness = defineQuillsRoute({
  method: "patch",
  path: "/help-center/articles/{articleId}/freshness",
  operationId: "updateQuillsHelpCenterArticleFreshness",
  summary: "Set a help-center article's owner, review date and linked entities",
  description:
    "Changes the fields that are sent; send at least one. `links` replaces the whole link list (duplicates are dropped). URL links must be absolute http or https URLs, otherwise 400. Existing stale flags are left as they are. Records a `help_center.article_freshness_updated` event. Requires the `quills:update` permission.",
  action: "update",
  params: articleParams,
  body: z
    .object({
      ownerId: flexibleToTypeIdSchema("principal")
        .nullable()
        .optional()
        .openapi({
          description:
            "Principal ID of a teammate to own the article; null removes the owner",
          example: "principal_01jd3v5w7x9y1z3a5b7c9d1e3f",
        }),
      reviewBy: z.iso
        .datetime({ offset: true })
        .max(64)
        .nullable()
        .optional()
        .openapi({
          description:
            "When the article is due for review, as an ISO 8601 date-time with an offset; null clears it",
          example: "2027-02-16T09:00:00Z",
        }),
      links: z.array(linkInputSchema).max(20).optional().openapi({
        description:
          "The complete new list of linked changelog entries, posts and URLs, up to 20. An empty array removes every link.",
      }),
    })
    .refine(
      (b) =>
        b.ownerId !== undefined ||
        b.reviewBy !== undefined ||
        b.links !== undefined,
      "Provide at least one field to update",
    ),
  response: freshnessArticleSchema,
  responseDescription: "Updated article freshness metadata",
  errors: {
    404: "Article not found or deleted, or `ownerId` is not a teammate principal",
  },
  event: ({ params }) => ({
    type: "help_center.article_freshness_updated",
    entityType: "article",
    entityId: params.articleId,
  }),
  handler: async ({ db, params, body }) => {
    const [article] = await db
      .select({ id: helpCenterArticles.id })
      .from(helpCenterArticles)
      .where(
        and(
          eq(helpCenterArticles.id, params.articleId),
          isNull(helpCenterArticles.deletedAt),
        ),
      )
      .for("update");
    if (!article)
      throw new HTTPException(404, { message: "Article not found" });

    if (body.ownerId) {
      const [owner] = await db
        .select({ id: principal.id })
        .from(principal)
        .where(
          and(eq(principal.id, body.ownerId), isNotNull(principal.kaneoUserId)),
        )
        .limit(1);
      if (!owner) throw new HTTPException(404, { message: "Owner not found" });
    }

    if (body.links !== undefined) {
      for (const link of body.links) {
        if (link.targetKind === "url") {
          try {
            const parsed = new URL(link.targetId);
            if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
              throw new HTTPException(400, {
                message: "Link URL must use http or https",
              });
            }
          } catch (err) {
            if (err instanceof HTTPException) throw err;
            throw new HTTPException(400, { message: "Invalid link URL" });
          }
        }
      }
    }

    await db
      .update(helpCenterArticles)
      .set({
        ...(body.ownerId !== undefined && { ownerId: body.ownerId }),
        ...(body.reviewBy !== undefined && {
          reviewBy: body.reviewBy ? new Date(body.reviewBy) : null,
        }),
        updatedAt: new Date(),
      })
      .where(eq(helpCenterArticles.id, article.id));

    if (body.links !== undefined) {
      await db
        .delete(kbArticleLinks)
        .where(eq(kbArticleLinks.articleId, article.id));
      const deduped = [
        ...new Map(
          body.links.map((l) => [`${l.targetKind}:${l.targetId}`, l]),
        ).values(),
      ];
      if (deduped.length) {
        await db.insert(kbArticleLinks).values(
          deduped.map((link) => ({
            articleId: article.id,
            targetKind: link.targetKind,
            targetId: link.targetId,
          })),
        );
      }
    }

    const [loaded] = await loadArticleFreshness(db, [article.id]);
    return loaded!;
  },
});

const markReviewed = defineQuillsRoute({
  method: "post",
  path: "/help-center/articles/{articleId}/mark-reviewed",
  operationId: "markQuillsHelpCenterArticleReviewed",
  summary: "Mark a help-center article as reviewed and clear staleness flags",
  description:
    "Sets `lastReviewedAt` to now, schedules the next review `nextReviewDays` days from now and clears the stale flag, which returns the article to AI answer sources. Votes cast before this review no longer count toward an `unhelpful_spike` flag. Records a `help_center.article_reviewed` event. Requires the `quills:update` permission.",
  action: "update",
  params: articleParams,
  body: z.object({
    nextReviewDays: z.number().int().min(1).max(730).openapi({
      description: "Days from now until the next review is due, 1 to 730",
      example: 90,
    }),
  }),
  response: freshnessArticleSchema,
  responseDescription: "The freshly reviewed article",
  errors: { 404: "Article not found or deleted" },
  event: ({ params }) => ({
    type: "help_center.article_reviewed",
    entityType: "article",
    entityId: params.articleId,
  }),
  handler: async ({ db, params, body }) => {
    const now = new Date();
    const nextReviewBy = new Date(
      now.getTime() + body.nextReviewDays * 86_400_000,
    );
    const [updated] = await db
      .update(helpCenterArticles)
      .set({
        lastReviewedAt: now,
        reviewBy: nextReviewBy,
        staleReason: null,
        staleDetails: null,
        staleFlaggedAt: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(helpCenterArticles.id, params.articleId),
          isNull(helpCenterArticles.deletedAt),
        ),
      )
      .returning({ id: helpCenterArticles.id });
    if (!updated)
      throw new HTTPException(404, { message: "Article not found" });
    const [loaded] = await loadArticleFreshness(db, [updated.id]);
    return loaded!;
  },
});

const flagStale = defineQuillsRoute({
  method: "post",
  path: "/help-center/articles/{articleId}/flag-stale",
  operationId: "flagQuillsHelpCenterArticleStale",
  summary:
    "Flag a help-center article as stale and exclude it from AI grounding",
  description:
    "Flags a live article as stale with the given reason, replacing any earlier flag and its details. A flagged article is left out of AI answer sources and appears in the review queue until it is marked reviewed. Records a `help_center.article_stale_flagged` event. Requires the `quills:update` permission.",
  action: "update",
  params: articleParams,
  body: z.object({
    reason: z.enum(STALE_REASONS).openapi({
      description:
        "Why the article is stale. `manual`: a teammate's judgment. `product_change`: the product changed. `review_overdue`, `unhelpful_spike` and `changelog_published` are the reasons the automatic checks use; a teammate can set them too.",
    }),
    details: z.string().trim().max(500).optional().openapi({
      description:
        "Free-text detail, up to 500 characters. Left out: the stored detail is cleared.",
      example: "The billing page moved to Settings > Plan.",
    }),
  }),
  response: freshnessArticleSchema,
  responseDescription: "The flagged article",
  errors: { 404: "Article not found or deleted" },
  event: ({ params, body }) => ({
    type: "help_center.article_stale_flagged",
    entityType: "article",
    entityId: params.articleId,
    payload: { reason: body.reason },
  }),
  handler: async ({ db, params, body }) => {
    const now = new Date();
    const [updated] = await db
      .update(helpCenterArticles)
      .set({
        staleReason: body.reason,
        staleDetails: body.details ?? null,
        staleFlaggedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(helpCenterArticles.id, params.articleId),
          isNull(helpCenterArticles.deletedAt),
        ),
      )
      .returning({ id: helpCenterArticles.id });
    if (!updated)
      throw new HTTPException(404, { message: "Article not found" });
    const [loaded] = await loadArticleFreshness(db, [updated.id]);
    return loaded!;
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...reviewQueue)
  .openapi(...updateFreshness)
  .openapi(...markReviewed)
  .openapi(...flagStale);
