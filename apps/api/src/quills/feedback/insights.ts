import {
  and,
  count,
  desc,
  eq,
  gte,
  isNull,
  lt,
  sql,
  type AnyColumn,
  type SQL,
} from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { boards, postTags } from "../../database/quills/schema/boards";
import {
  posts,
  postTagAssignments,
  postVotes,
} from "../../database/quills/schema/posts";
import { postSentiment } from "../../database/quills/schema/sentiment";
import { defineQuillsRoute } from "../framework/define-route";
import { findBoard, loadProjects, notTest, visiblePost } from "./visibility";

// Topic and sentiment insights (RFC 0003 feature 11). Every count reads only the posts that the
// caller can see: live posts on live boards that the caller can open, without test customers.

const DAY = 86_400_000;
const MAX_DAYS = 180;
const utcDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Whole UTC days, `from` and `to` included. The default is the last 30 days up to today. */
function insightsRange({ from, to }: { from?: string; to?: string }) {
  const end = Date.parse(to ?? utcDay(Date.now())) + DAY;
  const start = from ? Date.parse(from) : end - 30 * DAY;
  return { start, end, days: (end - start) / DAY };
}

const date = z.iso.date().optional();
const query = z
  .object({
    from: date.openapi({
      description:
        "First UTC day of the range, `YYYY-MM-DD`, included. Defaults to 30 days before the day after `to`.",
      example: "2026-10-01",
    }),
    to: date.openapi({
      description:
        "Last UTC day of the range, `YYYY-MM-DD`, included. Defaults to today.",
      example: "2026-10-31",
    }),
    boardId: flexibleToTypeIdSchema("board").optional().openapi({
      description:
        "Only posts on this board. The caller must be able to see it (404 otherwise).",
      example: "board_01jd3k8m2q5r7t9v1w3x5y7z9b",
    }),
  })
  .superRefine((value, ctx) => {
    const { days } = insightsRange(value);
    if (days < 1 || days > MAX_DAYS)
      ctx.addIssue({
        code: "custom",
        path: ["from"],
        message: `Use 1 to ${MAX_DAYS} days, with from on or before to`,
      });
  });

/** The UTC Monday that starts the week of a column. */
const week = (column: AnyColumn) =>
  sql<string>`to_char(date_trunc('week', ${column} at time zone 'UTC'), 'YYYY-MM-DD')`;
const between = (column: AnyColumn, start: number, end: number) =>
  and(gte(column, new Date(start)), lt(column, new Date(end)));
const perWeek = (rows: { week: string; n: number }[]) =>
  new Map(rows.map((row) => [row.week, row.n]));

const insights = defineQuillsRoute({
  method: "get",
  path: "/feedback/insights",
  operationId: "getQuillsFeedbackInsights",
  summary: "Get topic and sentiment insights for a date range",
  description: `Returns topic and sentiment insights for posts created in a date range: the most used tags, the sentiment of new posts, weekly post and vote counts, and the posts with the most new votes. Counts only the posts on boards you can see, without deleted posts and test customers. \`from\` and \`to\` are UTC days, both included, at most ${MAX_DAYS} days apart; the default is the last 30 days. Weeks start on Monday (UTC). Tags are the 20 most used on new posts; top posts are the 10 with the most new votes. Requires the \`quills:read\` permission.`,
  action: "read",
  query,
  load: loadProjects,
  response: z.object({
    from: z.string().openapi({
      description: "First UTC day of the range used, `YYYY-MM-DD`",
      example: "2026-10-01",
    }),
    to: z.string().openapi({
      description: "Last UTC day of the range used, `YYYY-MM-DD`",
      example: "2026-10-31",
    }),
    tags: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Tag ID",
            example: "post_tag_01jd3k8m2q5r7t9v1w3x5y7z9e",
          }),
          name: z.string().openapi({
            description: "Tag name",
            example: "Integrations",
          }),
          color: z.string().openapi({
            description: "Tag color as a hex code",
            example: "#8b5cf6",
          }),
          count: z.number().openapi({
            description: "Posts created in the range with this tag",
            example: 14,
          }),
        }),
      )
      .openapi({
        description:
          "Up to 20 tags most used on posts created in the range, most used first, then by name. Deleted tags are left out.",
      }),
    sentiment: z
      .object({
        positive: z.number().openapi({
          description: "New posts classified as positive",
          example: 9,
        }),
        neutral: z.number().openapi({
          description: "New posts classified as neutral",
          example: 22,
        }),
        negative: z.number().openapi({
          description: "New posts classified as negative",
          example: 6,
        }),
      })
      .openapi({
        description:
          "Sentiment of posts created in the range. Posts without a sentiment analysis are not counted.",
      }),
    weeks: z
      .array(
        z.object({
          week: z.string().openapi({
            description: "UTC Monday that starts the week, `YYYY-MM-DD`",
            example: "2026-09-29",
          }),
          posts: z.number().openapi({
            description: "Posts created that week, inside the range",
            example: 8,
          }),
          votes: z.number().openapi({
            description:
              "Votes cast that week, inside the range, including votes on merged duplicates",
            example: 41,
          }),
        }),
      )
      .openapi({
        description:
          "One row per week that overlaps the range, oldest first; weeks with no activity have zeros",
      }),
    topPosts: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Post ID",
            example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
          }),
          title: z.string().openapi({
            description: "Post title",
            example: "Export boards to CSV",
          }),
          boardName: z.string().openapi({
            description: "Name of the post's board",
            example: "Feature requests",
          }),
          newVotes: z.number().openapi({
            description: "Votes cast on the post in the range",
            example: 17,
          }),
        }),
      )
      .openapi({
        description:
          "Up to 10 posts with the most votes in the range, most first. Merged duplicates are left out.",
      }),
  }),
  responseDescription: "Insights for the range",
  errors: {
    400: "The range is not valid: `from` is after `to`, or the range is longer than 180 days",
    404: "No board with this ID that the caller can see",
  },
  handler: async ({ db, query, loaded: projects }) => {
    const { start, end } = insightsRange(query);
    // A hidden, deleted or foreign board is 404, so a filter cannot probe for it.
    if (query.boardId) await findBoard(db, query.boardId, projects);
    const visible: SQL = and(
      visiblePost(projects),
      query.boardId && eq(posts.boardId, query.boardId),
    )!;
    const newPosts = and(visible, between(posts.createdAt, start, end));

    const postWeeks = perWeek(
      await db
        .select({ week: week(posts.createdAt), n: count() })
        .from(posts)
        .where(newPosts)
        .groupBy(sql`1`),
    );
    // Votes on a merged duplicate count here, but not on the canonical post's top-posts row.
    const newVotes = and(
      visible,
      notTest(postVotes.principalId),
      between(postVotes.createdAt, start, end),
    );
    const voteWeeks = perWeek(
      await db
        .select({ week: week(postVotes.createdAt), n: count() })
        .from(postVotes)
        .innerJoin(posts, eq(posts.id, postVotes.postId))
        .where(newVotes)
        .groupBy(sql`1`),
    );
    const weeks = [];
    const firstDay = new Date(start).getUTCDay();
    for (let t = start - ((firstDay + 6) % 7) * DAY; t < end; t += 7 * DAY) {
      const key = utcDay(t);
      weeks.push({
        week: key,
        posts: postWeeks.get(key) ?? 0,
        votes: voteWeeks.get(key) ?? 0,
      });
    }

    const tags = await db
      .select({
        id: postTags.id,
        name: postTags.name,
        color: postTags.color,
        count: count(),
      })
      .from(postTagAssignments)
      .innerJoin(postTags, eq(postTags.id, postTagAssignments.tagId))
      .innerJoin(posts, eq(posts.id, postTagAssignments.postId))
      .where(and(newPosts, isNull(postTags.deletedAt)))
      .groupBy(postTags.workspaceId, postTags.id)
      .orderBy(desc(count()), postTags.name, postTags.id)
      .limit(20);
    const sentiment = { positive: 0, neutral: 0, negative: 0 };
    for (const row of await db
      .select({ sentiment: postSentiment.sentiment, n: count() })
      .from(postSentiment)
      .innerJoin(posts, eq(posts.id, postSentiment.postId))
      .where(newPosts)
      .groupBy(postSentiment.sentiment))
      sentiment[row.sentiment] = row.n;
    const topPosts = await db
      .select({
        id: posts.id,
        title: posts.title,
        boardName: boards.name,
        newVotes: count(),
      })
      .from(postVotes)
      .innerJoin(posts, eq(posts.id, postVotes.postId))
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .where(and(newVotes, isNull(posts.canonicalPostId)))
      .groupBy(posts.id, posts.title, boards.name)
      .orderBy(desc(count()), posts.id)
      .limit(10);

    return {
      from: utcDay(start),
      to: utcDay(end - DAY),
      tags,
      sentiment,
      weeks,
      topPosts,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...insights,
);
