// Response schema of the feedback analytics route.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";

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

export const analyticsResponse = z.object({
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
});
