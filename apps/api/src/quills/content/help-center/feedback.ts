import {
  daysFilter,
  performanceWithin,
  windowDays,
  windowStart,
} from "./performance-window";
import { notTestPrincipal } from "../../../database/quills/test-data";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  isNotNull,
  isNull,
  sql,
  type AnyColumn,
} from "drizzle-orm";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../../openapi";
import {
  helpCenterArticleFeedback,
  helpCenterArticles,
  helpCenterCategories,
  helpCenterSearchQueries,
} from "../../../database/quills/schema/kb";
import { defineQuillsRoute } from "../../framework/define-route";
import { statusOf } from "../../feedback/changelog";
import { articleParams } from "./articles";
import { conflict, notFound } from "./shared";

const limit = (fallback: number) =>
  z.coerce.number().int().min(1).max(100).default(fallback).openapi({
    description: "Maximum number of rows to return",
    example: fallback,
  });

const recordFeedback = defineQuillsRoute({
  method: "post",
  path: "/help-center/articles/{articleId}/feedback",
  operationId: "recordQuillsHelpCenterArticleFeedback",
  summary: "Record the caller's helpful or not-helpful vote on an article",
  description:
    "Records the calling teammate's vote on a live article in any publish state. Each person has one vote per article: voting again with the same value changes nothing, and a changed vote moves one count from the old value to the new one and clears the reason left on the earlier not-helpful vote. Updates the article's `helpfulCount` and `notHelpfulCount`. Records a `help_center.article_feedback_recorded` event, also for an unchanged vote. Requires the `quills:create` permission.",
  action: "create",
  params: articleParams,
  body: z.object({
    helpful: z.boolean().openapi({
      description: "True for a helpful vote, false for not helpful",
    }),
  }),
  response: z.object({
    feedbackId: z.string().openapi({
      description: "ID of the caller's vote",
      example: "kb_article_feedback_01jd3x7y9z1a3b5c7d9e1f3g5h",
    }),
    helpful: z.boolean().openapi({
      description:
        "The vote now recorded: true for helpful, false for not helpful",
    }),
    changed: z.boolean().openapi({
      description:
        "False when the caller's vote already had this value and nothing changed",
    }),
  }),
  responseDescription: "The caller's vote",
  errors: {
    404: "Article not found or deleted",
    409: "A concurrent vote by the same caller; retry",
  },
  event: ({ params }, result) => ({
    type: "help_center.article_feedback_recorded",
    entityType: "article",
    entityId: params.articleId,
    payload: {
      helpful: String(result.helpful),
      changed: String(result.changed),
    },
  }),
  handler: async ({ db, actor, params: { articleId }, body: { helpful } }) => {
    // The article row lock serializes this caller's votes and the count updates.
    const [target] = await db
      .select({ id: helpCenterArticles.id })
      .from(helpCenterArticles)
      .where(
        and(
          eq(helpCenterArticles.id, articleId),
          isNull(helpCenterArticles.deletedAt),
        ),
      )
      .for("no key update");
    if (!target) throw notFound("Article");
    const [existing] = await db
      .select({
        id: helpCenterArticleFeedback.id,
        helpful: helpCenterArticleFeedback.helpful,
      })
      .from(helpCenterArticleFeedback)
      .where(
        and(
          eq(helpCenterArticleFeedback.articleId, articleId),
          eq(helpCenterArticleFeedback.principalId, actor.principalId),
        ),
      );
    if (existing?.helpful === helpful)
      return { feedbackId: existing.id, helpful, changed: false };
    if (existing)
      await db
        .update(helpCenterArticleFeedback)
        .set({ helpful, reason: null })
        .where(eq(helpCenterArticleFeedback.id, existing.id));
    const [created] = existing
      ? []
      : await db
          .insert(helpCenterArticleFeedback)
          .values({ articleId, principalId: actor.principalId, helpful })
          .onConflictDoNothing()
          .returning({ id: helpCenterArticleFeedback.id });
    if (!existing && !created) throw conflict("A concurrent vote; retry");
    // A new vote adds one; a changed vote also takes one from the other count.
    const delta = (column: AnyColumn, gains: boolean) =>
      gains ? sql`${column} + 1` : existing ? sql`${column} - 1` : undefined;
    await db
      .update(helpCenterArticles)
      .set({
        helpfulCount: delta(helpCenterArticles.helpfulCount, helpful),
        notHelpfulCount: delta(helpCenterArticles.notHelpfulCount, !helpful),
      })
      .where(eq(helpCenterArticles.id, articleId));
    return { feedbackId: (existing ?? created)!.id, helpful, changed: true };
  },
});

const listReasons = defineQuillsRoute({
  method: "get",
  path: "/help-center/articles/{articleId}/feedback-reasons",
  operationId: "listQuillsHelpCenterArticleFeedbackReasons",
  summary: "List the reasons left on an article's not-helpful votes",
  description:
    "Lists the written reasons on the article's not-helpful votes, newest vote first, up to `limit`. Votes without a reason are left out. Works for deleted articles too. Requires the `quills:read` permission.",
  action: "read",
  params: articleParams,
  query: z.object({ days: daysFilter, limit: limit(50) }),
  response: z.object({
    reasons: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "ID of the not-helpful vote",
            example: "kb_article_feedback_01jd3x7y9z1a3b5c7d9e1f3g5h",
          }),
          reason: z.string().openapi({
            description: "The reason the voter wrote",
            example:
              "The screenshots show an older version of the settings page.",
          }),
          createdAt: responseTimestamp.openapi({
            description: "When the vote was first recorded",
            example: "2026-11-18T14:32:05.000Z",
          }),
        }),
      )
      .openapi({ description: "Reasons, newest vote first" }),
  }),
  responseDescription: "Reasons, newest first",
  errors: { 404: "Article not found" },
  handler: async ({ db, params: { articleId }, query }) => {
    const [found] = await db
      .select({ id: helpCenterArticles.id })
      .from(helpCenterArticles)
      .where(eq(helpCenterArticles.id, articleId));
    if (!found) throw notFound("Article");
    const rows = await db
      .select({
        id: helpCenterArticleFeedback.id,
        reason: helpCenterArticleFeedback.reason,
        createdAt: helpCenterArticleFeedback.createdAt,
      })
      .from(helpCenterArticleFeedback)
      .where(
        and(
          eq(helpCenterArticleFeedback.articleId, articleId),
          eq(helpCenterArticleFeedback.helpful, false),
          isNotNull(helpCenterArticleFeedback.reason),
          query.days
            ? gte(helpCenterArticleFeedback.createdAt, windowStart(query.days))
            : undefined,
          query.days
            ? notTestPrincipal(helpCenterArticleFeedback.principalId)
            : undefined,
        ),
      )
      .orderBy(desc(helpCenterArticleFeedback.createdAt))
      .limit(query.limit);
    return {
      reasons: rows.map((row) => ({ ...row, reason: row.reason ?? "" })),
    };
  },
});

const listPerformance = defineQuillsRoute({
  method: "get",
  path: "/help-center/analytics/articles",
  operationId: "listQuillsHelpCenterArticlePerformance",
  summary: "Rank live articles by views with their feedback counts",
  description:
    "Lists live articles in every publish state, sorted by view count (most or least first), then helpful votes and ID descending, up to `limit`. With `days` use retained portal page views and current votes first recorded during the window. View history starts when collection is enabled. There is no paging. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    days: daysFilter,
    order: z.enum(["most", "least"]).optional().openapi({
      description: "Order by most (default) or least views before limiting.",
    }),
    limit: limit(100),
  }),
  response: z.object({
    articles: z
      .array(
        z.object({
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
          status: z.enum(["draft", "scheduled", "published"]).openapi({
            description:
              "`draft`: not published. `scheduled`: publishes at a future time. `published`: live now.",
          }),
          categoryName: z.string().openapi({
            description: "Name of the article's category in the default locale",
            example: "Account",
          }),
          viewCount: z.number().openapi({
            description:
              "Retained portal views during the requested window, or the stored lifetime total if days is omitted",
            example: 318,
          }),
          helpfulCount: z.number().openapi({
            description: 'Number of current "helpful" votes',
            example: 27,
          }),
          notHelpfulCount: z.number().openapi({
            description: 'Number of current "not helpful" votes',
            example: 3,
          }),
        }),
      )
      .openapi({ description: "Articles, most viewed first" }),
  }),
  responseDescription: "Articles by view count",
  handler: async ({ db, query }) => {
    const rows = query.days
      ? await performanceWithin(
          db,
          query.days,
          query.limit,
          query.order === "least",
        )
      : await db
          .select({
            id: helpCenterArticles.id,
            slug: helpCenterArticles.slug,
            title: helpCenterArticles.title,
            publishedAt: helpCenterArticles.publishedAt,
            categoryName: helpCenterCategories.name,
            viewCount: helpCenterArticles.viewCount,
            helpfulCount: helpCenterArticles.helpfulCount,
            notHelpfulCount: helpCenterArticles.notHelpfulCount,
          })
          .from(helpCenterArticles)
          .innerJoin(
            helpCenterCategories,
            eq(helpCenterCategories.id, helpCenterArticles.categoryId),
          )
          .where(isNull(helpCenterArticles.deletedAt))
          .orderBy(
            query.order === "least"
              ? asc(helpCenterArticles.viewCount)
              : desc(helpCenterArticles.viewCount),
            desc(helpCenterArticles.helpfulCount),
            desc(helpCenterArticles.id),
          )
          .limit(query.limit);
    return {
      articles: rows.map(({ publishedAt, ...row }) => ({
        ...row,
        status: statusOf(publishedAt),
      })),
    };
  },
});

const listSearchTerms = defineQuillsRoute({
  method: "get",
  path: "/help-center/analytics/search-terms",
  operationId: "listQuillsHelpCenterSearchTerms",
  summary: "Rank visitor search terms in a trailing window",
  description:
    "Lists the search terms visitors used in the last `days` days, grouped after trimming, collapsing spaces and lower-casing, up to `limit`. Sorted by search count, then most recent search, then term. `zeroResultSearches` shows the content gaps. The window is capped at the search log retention period (90 days by default); the response's `days` is the window used. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    days: z.coerce.number().int().min(1).max(365).default(30).openapi({
      description:
        "Length of the trailing window in days, counted back from now. Capped at the search log retention period.",
      example: 30,
    }),
    noResults: z.enum(["true", "false"]).optional().openapi({
      description:
        "Only include terms with at least one zero-result search, before ranking and limiting.",
    }),
    limit: limit(50),
  }),
  response: z.object({
    days: z.number().openapi({
      description:
        "The window used, in days: `days`, or the retention period when that is shorter",
      example: 30,
    }),
    terms: z
      .array(
        z.object({
          term: z.string().openapi({
            description:
              "The most recent spelling a visitor typed for this term",
            example: "Reset password",
          }),
          normalizedQuery: z.string().openapi({
            description:
              "The grouping key: the query trimmed, with spaces collapsed and lower-cased",
            example: "reset password",
          }),
          searches: z.number().openapi({
            description: "Number of searches for the term in the window",
            example: 41,
          }),
          zeroResultSearches: z.number().openapi({
            description: "Number of those searches that returned no article",
            example: 5,
          }),
          lastSearchedAt: responseTimestamp.openapi({
            description: "When the term was last searched",
            example: "2026-11-30T16:04:11.000Z",
          }),
        }),
      )
      .openapi({ description: "Search terms, most searched first" }),
  }),
  responseDescription: "Terms by search count",
  handler: async ({ db, query }) => {
    const q = helpCenterSearchQueries;
    const days = windowDays(query.days);
    const rows = await db
      .select({
        term: sql<string>`(array_agg(${q.query} order by ${q.createdAt} desc))[1]`,
        normalizedQuery: q.normalizedQuery,
        searches: sql<number>`count(*)::int`,
        zeroResultSearches: sql<number>`(count(*) filter (where ${q.resultsCount} = 0))::int`,
        lastSearchedAt: sql<string>`max(${q.createdAt})`,
      })
      .from(q)
      .where(
        gte(q.createdAt, new Date(Date.now() - days * 24 * 60 * 60 * 1000)),
      )
      .groupBy(q.normalizedQuery)
      .having(
        query.noResults === "true"
          ? sql`count(*) filter (where ${q.resultsCount} = 0)>0`
          : undefined,
      )
      .orderBy(
        sql`count(*) desc, max(${q.createdAt}) desc, ${q.normalizedQuery}`,
      )
      .limit(query.limit);
    return {
      days,
      terms: rows.map((row) => ({
        ...row,
        lastSearchedAt: new Date(row.lastSearchedAt),
      })),
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...recordFeedback)
  .openapi(...listReasons)
  .openapi(...listPerformance)
  .openapi(...listSearchTerms);
