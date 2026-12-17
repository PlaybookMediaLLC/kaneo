import { z } from "../../../openapi";
import { and, desc, asc, eq, gte, isNull, sql } from "drizzle-orm";
import {
  helpCenterArticles as articles,
  helpCenterArticleFeedback as feedback,
  helpCenterCategories as categories,
} from "../../../database/quills/schema/kb";
import { pageViews } from "../../../database/quills/schema/visitor-analytics";
import { notTestPrincipal } from "../../../database/quills/test-data";
import type { Database } from "../../framework/define-route";

export function windowDays(requested: number) {
  const days = Number(process.env.QUILLS_LOG_RETENTION_DAYS ?? 90);
  return Math.min(
    requested,
    Number.isInteger(days) && days >= 1 && days <= 3650 ? days : 90,
  );
}
export function windowStart(requested: number) {
  return new Date(Date.now() - windowDays(requested) * 86_400_000);
}

// Use the public numeric ID. Slug and translation changes must not split an article's views.
// Aggregate the two facts separately so a vote cannot multiply page views.
export function performanceWithin(
  db: Database,
  days: number,
  limit: number,
  least: boolean,
) {
  const since = windowStart(days);
  const urlId = sql<string>`substring(${pageViews.path} from '/hc/[^/]+/articles/([0-9]+)-[^/]+/?$')`;
  const views = db
    .select({
      urlId: urlId.as("url_number"),
      count: sql<number>`count(*)::int`.as("views"),
    })
    .from(pageViews)
    .where(
      and(
        gte(pageViews.occurredAt, since),
        eq(pageViews.surface, "portal"),
        sql`${pageViews.path} like '%/hc/%/articles/%'`,
        notTestPrincipal(pageViews.principalId),
      ),
    )
    .groupBy(urlId)
    .as("view_totals");
  const votes = feedbackWithin(db, since);
  const viewCount = sql<number>`coalesce(${views.count},0)`;
  const helpfulCount = sql<number>`coalesce(${votes.helpful},0)`;
  return db
    .select({
      id: articles.id,
      slug: articles.slug,
      title: articles.title,
      publishedAt: articles.publishedAt,
      categoryName: categories.name,
      viewCount,
      helpfulCount,
      notHelpfulCount: sql<number>`coalesce(${votes.negative},0)`,
    })
    .from(articles)
    .innerJoin(categories, eq(categories.id, articles.categoryId))
    .leftJoin(views, sql`${views.urlId}=${articles.urlId}::text`)
    .leftJoin(votes, eq(votes.articleId, articles.id))
    .where(isNull(articles.deletedAt))
    .orderBy(
      least ? asc(viewCount) : desc(viewCount),
      desc(helpfulCount),
      desc(articles.id),
    )
    .limit(limit);
}

export const daysFilter = z.coerce
  .number()
  .int()
  .min(1)
  .max(365)
  .optional()
  .openapi({
    description:
      "Trailing days, capped by log retention. Omit for lifetime totals.",
    example: 30,
  });

function feedbackWithin(db: Database, since: Date) {
  return db
    .select({
      articleId: feedback.articleId,
      helpful:
        sql<number>`(count(*) filter(where ${feedback.helpful}))::int`.as(
          "positive",
        ),
      negative:
        sql<number>`(count(*) filter(where not ${feedback.helpful}))::int`.as(
          "negative",
        ),
    })
    .from(feedback)
    .where(
      and(
        gte(feedback.createdAt, since),
        notTestPrincipal(feedback.principalId),
      ),
    )
    .groupBy(feedback.articleId)
    .as("vote_totals");
}
