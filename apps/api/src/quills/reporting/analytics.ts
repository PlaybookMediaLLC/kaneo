import {
  and,
  count,
  desc,
  eq,
  gte,
  isNotNull,
  isNull,
  lte,
  ne,
  sql,
  type AnyColumn,
} from "drizzle-orm";
import {
  apiRouter,
  nullableResponseTimestamp,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import { changelogEntries } from "../../database/quills/schema/changelog";
import {
  postComments,
  posts,
  postVotes,
} from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import { defineQuillsRoute } from "../framework/define-route";
import { loadProjects, notTest, visiblePost } from "../feedback/visibility";
// Feedback analytics, computed from the live rows for the caller. The analytics_daily_stats and
// analytics_top_posts snapshots are workspace-wide (they count hidden boards), so they are not read.

/** Reporting periods in days, as the source and the visitor rollup define them. */
export const periods = { "7d": 7, "30d": 30, "90d": 90, "12m": 365 } as const;
export const periodQuery = z.object({
  period: z.enum(["7d", "30d", "90d", "12m"]).default("30d").openapi({
    description:
      "Reporting period in whole UTC days, today included. `7d`: 7 days. `30d`: 30 days. `90d`: 90 days. `12m`: 365 days. Deltas compare it with the period of the same length just before.",
  }),
});
export const utcDay = (date: Date) => date.toISOString().slice(0, 10);
/** Period-over-period change in percent; 100 when the previous period was empty. */
const delta = (current: number, previous: number) =>
  previous === 0
    ? current > 0
      ? 100
      : 0
    : Math.round(((current - previous) / previous) * 100);

const total = z.object({
  total: z.number().openapi({
    description: "Count in the current period",
    example: 42,
  }),
  delta: z.number().openapi({
    description:
      "Change from the previous period in percent, rounded to a whole number. 100 when the previous period was empty and the current one is not; 0 when both are empty.",
    example: 12,
  }),
});

const analytics = defineQuillsRoute({
  method: "get",
  path: "/reporting/analytics",
  operationId: "getQuillsAnalyticsData",
  summary: "Get feedback analytics for a period",
  description: [
    "Returns feedback activity for the period, computed live: totals with period-over-period deltas, daily counts, posts per status and per board, the 10 most voted new posts, and changelog reach.",
    "Counts only what the caller can see: posts on boards the caller can open, with deleted posts, deleted comments and test customers left out. Requires the `quills:read` permission.",
  ].join("\n\n"),
  action: "read",
  query: periodQuery.extend({
    /** The number of most viewed changelog entries. */
    changelogLimit: pagingNumber(1, 20, 5).openapi({
      description:
        "Number of most viewed published changelog entries to return in `changelog.topEntries`",
      example: 5,
    }),
  }),
  response: z.object({
    summary: z
      .object({
        posts: total.openapi({ description: "Posts created" }),
        votes: total.openapi({ description: "Votes cast" }),
        comments: total.openapi({ description: "Comments written" }),
        users: total.openapi({
          description:
            "Customers who signed up for an account. Teammates, anonymous visitors and test customers are not counted.",
        }),
      })
      .openapi({ description: "Totals for the period with deltas" }),
    dailyStats: z
      .array(
        z.object({
          date: z.string().openapi({
            description: "UTC day in `YYYY-MM-DD` form",
            example: "2026-11-18",
          }),
          posts: z.number().openapi({
            description: "Posts created that day",
            example: 4,
          }),
          votes: z.number().openapi({
            description: "Votes cast that day",
            example: 17,
          }),
          comments: z.number().openapi({
            description: "Comments written that day",
            example: 6,
          }),
          users: z.number().openapi({
            description: "Customer signups that day",
            example: 2,
          }),
        }),
      )
      .openapi({
        description:
          "One row per UTC day of the period, oldest first, today included. Days with no activity have zeros.",
      }),
    statusDistribution: z
      .array(
        z.object({
          statusId: z.string().openapi({
            description: "Post status ID",
            example: "post_status_01jd3k8m2q5r7t9v1w3x5y7z9a",
          }),
          status: z.string().openapi({
            description: "Status name",
            example: "Planned",
          }),
          color: z.string().openapi({
            description: "Status color as a hex code",
            example: "#3b82f6",
          }),
          category: z.string().openapi({
            description:
              "Status category. `active`: still being considered or worked on. `complete`: shipped. `closed`: closed without shipping.",
            example: "active",
          }),
          count: z.number().openapi({
            description: "Posts currently in this status",
            example: 23,
          }),
        }),
      )
      .openapi({
        description:
          "Current post count per status across all time, not only the period, in status order. Statuses with no posts are left out.",
      }),
    boardBreakdown: z
      .array(
        z.object({
          boardId: z.string().openapi({
            description: "Board ID",
            example: "board_01jd3k8m2q5r7t9v1w3x5y7z9b",
          }),
          board: z.string().openapi({
            description: "Board name",
            example: "Feature requests",
          }),
          count: z.number().openapi({
            description: "Posts created on the board in the period",
            example: 11,
          }),
        }),
      )
      .openapi({
        description:
          "Posts created in the period per board, most first. Boards with no new posts are left out.",
      }),
    topPosts: z
      .array(
        z.object({
          rank: z.number().openapi({
            description: "Position in the list, starting at 1",
            example: 1,
          }),
          postId: z.string().openapi({
            description: "Post ID",
            example: "post_01jd3k8m2q5r7t9v1w3x5y7z9c",
          }),
          title: z.string().openapi({
            description: "Post title",
            example: "Dark mode for the dashboard",
          }),
          voteCount: z.number().openapi({
            description:
              "Votes cast on the post in the period, test customers left out",
            example: 31,
          }),
          commentCount: z.number().openapi({
            description:
              "Comments written on the post in the period, deleted comments and test customers left out",
            example: 8,
          }),
          boardName: z.string().openapi({
            description: "Name of the post's board",
            example: "Feature requests",
          }),
          statusName: z.string().nullable().openapi({
            description: "Name of the post's status. Null when it has none.",
            example: "Under review",
          }),
        }),
      )
      .openapi({
        description:
          "Up to 10 posts created in the period, most votes in the period first, then newest first",
      }),
    changelog: z
      .object({
        publishedCount: z.number().openapi({
          description:
            "Published changelog entries in total, not only the period",
          example: 38,
        }),
        publishedInPeriod: z.number().openapi({
          description: "Changelog entries published in the period",
          example: 3,
        }),
        totalViews: z.number().openapi({
          description: "Sum of the view counts of all published entries",
          example: 5120,
        }),
        topEntries: z
          .array(
            z.object({
              id: z.string().openapi({
                description: "Changelog entry ID",
                example: "changelog_01jd3k8m2q5r7t9v1w3x5y7z9d",
              }),
              title: z.string().openapi({
                description: "Entry title",
                example: "Faster board filters",
              }),
              viewCount: z.number().openapi({
                description: "Times the entry was viewed, all time",
                example: 860,
              }),
              publishedAt: responseTimestamp.openapi({
                description: "When the entry was published, in ISO 8601 UTC",
                example: "2026-11-19T09:10:00.000Z",
              }),
            }),
          )
          .openapi({
            description:
              "The `changelogLimit` most viewed published entries, most views first",
          }),
      })
      .openapi({
        description:
          "Changelog reach. Only published entries count; deleted and scheduled entries are left out.",
      }),
    computedAt: nullableResponseTimestamp.openapi({
      description:
        "When these numbers were computed (the request time), in ISO 8601 UTC",
      example: "2026-11-20T08:00:00.000Z",
    }),
  }),
  responseDescription: "Feedback analytics",
  load: loadProjects,
  handler: async ({ db, query, loaded: projects }) => {
    const now = new Date();
    const days = periods[query.period];
    // Whole UTC days with today included, as visitor analytics counts them; the previous period has
    // the same length.
    const today = new Date(`${utcDay(now)}T00:00:00.000Z`).getTime();
    const start = new Date(today - (days - 1) * 86_400_000);
    const previousStart = new Date(start.getTime() - days * 86_400_000);
    const visible = visiblePost(projects);
    const day = (column: AnyColumn) =>
      sql<string>`to_char(${column} at time zone 'UTC', 'YYYY-MM-DD')`;
    const perDay = async (
      rows: Promise<{ day: string; n: number }[]>,
    ): Promise<Map<string, number>> =>
      new Map((await rows).map((r) => [r.day, r.n]));

    const postDays = await perDay(
      db
        .select({ day: day(posts.createdAt), n: count() })
        .from(posts)
        .where(and(visible, gte(posts.createdAt, previousStart)))
        .groupBy(sql`1`),
    );
    const voteDays = await perDay(
      db
        .select({ day: day(postVotes.createdAt), n: count() })
        .from(postVotes)
        .innerJoin(posts, eq(posts.id, postVotes.postId))
        .where(
          and(
            visible,
            notTest(postVotes.principalId),
            gte(postVotes.createdAt, previousStart),
          ),
        )
        .groupBy(sql`1`),
    );
    const commentDays = await perDay(
      db
        .select({ day: day(postComments.createdAt), n: count() })
        .from(postComments)
        .innerJoin(posts, eq(posts.id, postComments.postId))
        .where(
          and(
            visible,
            isNull(postComments.deletedAt),
            notTest(postComments.principalId),
            gte(postComments.createdAt, previousStart),
          ),
        )
        .groupBy(sql`1`),
    );
    // A signup is a customer with an account, as the source counts it.
    const userDays = await perDay(
      db
        .select({ day: day(principal.createdAt), n: count() })
        .from(principal)
        .where(
          and(
            isNotNull(principal.userId),
            isNull(principal.kaneoUserId),
            isNull(principal.testOwnerPrincipalId),
            eq(principal.role, "user"),
            ne(principal.type, "anonymous"),
            gte(principal.createdAt, previousStart),
          ),
        )
        .groupBy(sql`1`),
    );

    const startDay = utcDay(start);
    const window = (map: Map<string, number>, current: boolean) =>
      [...map].reduce(
        (sum, [d, n]) => (d >= startDay === current ? sum + n : sum),
        0,
      );
    const summary = (map: Map<string, number>) => {
      const current = window(map, true);
      return { total: current, delta: delta(current, window(map, false)) };
    };
    const dailyStats = [];
    for (let t = start.getTime(); t <= now.getTime(); t += 86_400_000) {
      const date = utcDay(new Date(t));
      dailyStats.push({
        date,
        posts: postDays.get(date) ?? 0,
        votes: voteDays.get(date) ?? 0,
        comments: commentDays.get(date) ?? 0,
        users: userDays.get(date) ?? 0,
      });
    }

    const statusDistribution = await db
      .select({
        statusId: postStatuses.id,
        status: postStatuses.name,
        color: postStatuses.color,
        category: postStatuses.category,
        count: count(),
      })
      .from(posts)
      .innerJoin(postStatuses, eq(postStatuses.id, posts.statusId))
      .where(visible)
      .groupBy(postStatuses.workspaceId, postStatuses.id)
      .orderBy(postStatuses.position, postStatuses.id);
    const boardBreakdown = await db
      .select({ boardId: boards.id, board: boards.name, count: count() })
      .from(posts)
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .where(and(visible, gte(posts.createdAt, start)))
      .groupBy(boards.workspaceId, boards.id)
      .orderBy(desc(count()), boards.id);

    const voteCount =
      sql<number>`(select count(*) from ${postVotes} where ${postVotes.postId} = ${posts.id} and ${postVotes.createdAt} >= ${start} and ${notTest(postVotes.principalId)})`.mapWith(
        Number,
      );
    const commentCount =
      sql<number>`(select count(*) from ${postComments} where ${postComments.postId} = ${posts.id} and ${postComments.createdAt} >= ${start} and ${postComments.deletedAt} is null and ${notTest(postComments.principalId)})`.mapWith(
        Number,
      );
    const top = await db
      .select({
        postId: posts.id,
        title: posts.title,
        voteCount,
        commentCount,
        boardName: boards.name,
        statusName: postStatuses.name,
      })
      .from(posts)
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .leftJoin(postStatuses, eq(postStatuses.id, posts.statusId))
      .where(and(visible, gte(posts.createdAt, start)))
      .orderBy(desc(voteCount), desc(posts.createdAt), posts.id)
      .limit(10);

    const live = and(
      isNull(changelogEntries.deletedAt),
      isNotNull(changelogEntries.publishedAt),
      lte(changelogEntries.publishedAt, now),
    );
    const [changelog] = await db
      .select({
        publishedCount: count(),
        publishedInPeriod:
          sql<number>`count(*) filter (where ${changelogEntries.publishedAt} >= ${start})`.mapWith(
            Number,
          ),
        totalViews:
          sql<number>`coalesce(sum(${changelogEntries.viewCount}), 0)`.mapWith(
            Number,
          ),
      })
      .from(changelogEntries)
      .where(live);
    const topEntries = await db
      .select({
        id: changelogEntries.id,
        title: changelogEntries.title,
        viewCount: changelogEntries.viewCount,
        publishedAt: changelogEntries.publishedAt,
      })
      .from(changelogEntries)
      .where(live)
      .orderBy(desc(changelogEntries.viewCount), changelogEntries.id)
      .limit(query.changelogLimit);

    return {
      summary: {
        posts: summary(postDays),
        votes: summary(voteDays),
        comments: summary(commentDays),
        users: summary(userDays),
      },
      dailyStats,
      statusDistribution,
      boardBreakdown,
      topPosts: top.map((row, i) => ({ rank: i + 1, ...row })),
      changelog: {
        ...changelog!,
        // `live` keeps only published entries.
        topEntries: topEntries.map((entry) => ({
          ...entry,
          publishedAt: entry.publishedAt!,
        })),
      },
      computedAt: now,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...analytics,
);
