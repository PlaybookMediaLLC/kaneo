import { and, asc, eq, gte } from "drizzle-orm";
import {
  apiRouter,
  nullableResponseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  VISITOR_SURFACES,
  VISITOR_TOP_DIMENSIONS as dimensions,
  visitorStatsDaily,
  visitorTopStats,
} from "../../database/quills/schema/visitor-analytics";
import { defineQuillsRoute } from "../framework/define-route";
import { periodQuery, periods, utcDay } from "./analytics";

// Visitor analytics from the hourly rollup (database/quills/visitor-rollup.ts), never the raw
// page_views partitions, so the cost stays flat. The rollup leaves out test customers' page views.
// Range uniques are the sum of daily uniques: the visitor hash is salted per day.

const metric = z.object({
  current: z.number().openapi({
    description: "Total for the current period",
    example: 1840,
  }),
  /** Period-over-period change in percent; null when the previous period is empty. */
  delta: z.number().nullable().openapi({
    description:
      "Change from the previous period in percent, rounded to a whole number. Null when the previous period had none.",
    example: -8,
  }),
});
const ranked = z
  .array(
    z.object({
      label: z.string().openapi({
        description: "Dimension value, such as a page path or a country code",
        example: "/roadmap",
      }),
      count: z.number().openapi({
        description: "Unique visitors with this value in the period",
        example: 312,
      }),
    }),
  )
  .openapi({
    description: "Up to 10 values, most unique visitors first, then by label",
  });
type Daily = {
  uniqueVisitors: number;
  pageviews: number;
  visits: number;
};

const visitorAnalytics = defineQuillsRoute({
  method: "get",
  path: "/reporting/visitor-analytics",
  operationId: "getQuillsVisitorAnalyticsData",
  summary: "Get portal and widget visitor analytics for a period",
  description: [
    "Returns unique visitors, page views and visits for the portal and widget, per day and in total with period-over-period deltas, plus the top pages, traffic sources, countries, devices, browsers and operating systems.",
    "Numbers come from an hourly rollup of the page views that `createQuillsTrack` records, so the last hour may be missing. Test customers' views are left out. A visit starts when a visitor returns after more than 30 minutes without a page view. The visitor hash changes every UTC day, so a period's unique visitors are the sum of its daily unique visitors. Requires the `quills:read` permission.",
  ].join("\n\n"),
  action: "read",
  query: periodQuery.extend({
    surface: z.enum(VISITOR_SURFACES).default("all").openapi({
      description:
        "Which views to count. `all`: portal and widget together. `portal`: the public feedback portal only. `widget`: the embedded widget only.",
    }),
  }),
  response: z.object({
    uniqueVisitors: metric.openapi({
      description: "Unique visitors, summed per day",
    }),
    pageviews: metric.openapi({ description: "Page views" }),
    visits: metric.openapi({
      description: "Visits (sessions split by 30 minutes of inactivity)",
    }),
    dailyStats: z
      .array(
        z.object({
          date: z.string().openapi({
            description: "UTC day in `YYYY-MM-DD` form",
            example: "2026-11-18",
          }),
          uniqueVisitors: z.number().openapi({
            description: "Unique visitors that day",
            example: 96,
          }),
          pageviews: z.number().openapi({
            description: "Page views that day",
            example: 410,
          }),
          visits: z.number().openapi({
            description: "Visits that day",
            example: 128,
          }),
        }),
      )
      .openapi({
        description:
          "One row per UTC day of the period that has rolled-up data, oldest first. Days without data are left out.",
      }),
    top: z
      .object(
        Object.fromEntries(dimensions.map((d) => [d, ranked])) as Record<
          (typeof dimensions)[number],
          typeof ranked
        >,
      )
      .openapi({
        description:
          "Top values per dimension for the period, ranked by unique visitors. `page`: page path. `source`: campaign source or referrer host. `country`: CDN country code. `device`: `desktop`, `mobile` or `tablet`. `browser` and `os`: browser and operating system names. Views without a value for a dimension are left out of it.",
      }),
    computedAt: nullableResponseTimestamp.openapi({
      description:
        "When the rollup last computed the newest day, in ISO 8601 UTC. Null when neither this period nor the previous one has rolled-up data.",
      example: "2026-11-20T08:00:00.000Z",
    }),
  }),
  responseDescription: "Visitor analytics",
  handler: async ({ db, query }) => {
    const days = periods[query.period];
    const now = Date.now();
    // The current window is the last `days` calendar days including today.
    const start = utcDay(new Date(now - (days - 1) * 86_400_000));
    const previousStart = utcDay(new Date(now - (2 * days - 1) * 86_400_000));
    const daily = await db
      .select({
        date: visitorStatsDaily.date,
        uniqueVisitors: visitorStatsDaily.uniqueVisitors,
        pageviews: visitorStatsDaily.pageviews,
        visits: visitorStatsDaily.visits,
        computedAt: visitorStatsDaily.computedAt,
      })
      .from(visitorStatsDaily)
      .where(
        and(
          eq(visitorStatsDaily.surface, query.surface),
          gte(visitorStatsDaily.date, previousStart),
        ),
      )
      .orderBy(asc(visitorStatsDaily.date));
    const topRows = await db
      .select({
        dimension: visitorTopStats.dimension,
        label: visitorTopStats.label,
        count: visitorTopStats.count,
      })
      .from(visitorTopStats)
      .where(
        and(
          eq(visitorTopStats.period, query.period),
          eq(visitorTopStats.surface, query.surface),
        ),
      )
      .orderBy(asc(visitorTopStats.dimension), asc(visitorTopStats.rank));

    const current = daily.filter((r) => r.date >= start);
    const previous = daily.filter((r) => r.date < start);
    const sum = (rows: Daily[], key: keyof Daily) =>
      rows.reduce((total, row) => total + row[key], 0);
    const withDelta = (key: keyof Daily) => {
      const value = sum(current, key);
      const before = sum(previous, key);
      return {
        current: value,
        delta:
          before > 0 ? Math.round(((value - before) / before) * 100) : null,
      };
    };
    const top = Object.fromEntries(
      dimensions.map((dimension) => [
        dimension,
        topRows
          .filter((row) => row.dimension === dimension)
          .map(({ label, count }) => ({ label, count })),
      ]),
    ) as Record<(typeof dimensions)[number], z.input<typeof ranked>>;
    return {
      uniqueVisitors: withDelta("uniqueVisitors"),
      pageviews: withDelta("pageviews"),
      visits: withDelta("visits"),
      dailyStats: current.map(({ computedAt: _, ...row }) => row),
      top,
      computedAt: daily.at(-1)?.computedAt ?? null,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...visitorAnalytics,
);
