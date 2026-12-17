// Response schema of the admin overview route.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";

const postItem = z.object({
  id: z.string().openapi({
    description: "Post ID",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  title: z.string().openapi({
    description: "Post title",
    example: "Export boards to CSV",
  }),
  votesLast7d: z.number().int().nonnegative().openapi({
    description: "Votes in the last seven days, excluding test accounts",
    example: 4,
  }),
  comments: z.number().int().nonnegative().openapi({
    description: "Live public comments from real participants",
    example: 2,
  }),
  ownerName: z
    .string()
    .nullable()
    .openapi({ description: "Assigned teammate display name", example: "Sam" }),
  updatedAt: responseTimestamp.openapi({
    description: "Last request update",
    example: "2026-11-18T14:32:05.000Z",
  }),
  boardName: z.string().openapi({
    description: "Name of the post's board",
    example: "Feature requests",
  }),
  statusName: z.string().openapi({
    description: "Name of the post's status",
    example: "Open",
  }),
  at: responseTimestamp.openapi({
    description:
      "Sort time in ISO 8601 UTC: when the post was created (`review`) or last updated (`announce`)",
    example: "2026-11-18T14:32:05.000Z",
  }),
  mine: z.boolean().openapi({
    description: "True when the caller owns the post",
  }),
});

export const adminOverviewResponse = z.object({
  support: z
    .object({
      waitingCount: z.number().openapi({
        description:
          "Visible open conversations awaiting a reply, excluding archived threads and spam",
        example: 7,
      }),
      waiting: z
        .array(
          z.object({
            id: z.string().openapi({
              description: "Conversation ID",
              example: "conversation_01jd3k8m2q5r7t9v1w3x5y7z9b",
            }),
            title: z.string().openapi({
              description:
                "Conversation subject, else the last message preview, else `Conversation`",
              example: "Can't log in after password reset",
            }),
            customer: z.string().nullable().openapi({
              description: "Visitor display name",
              example: "Alex",
            }),
            assigneeName: z.string().nullable().openapi({
              description: "Assigned teammate display name",
              example: "Sam",
            }),
            preview: z.string().nullable().openapi({
              description: "Latest message preview",
              example: "Can you help?",
            }),
            priority: z.string().openapi({
              description:
                "Triage priority: `none`, `low`, `medium`, `high` or `urgent`",
              example: "high",
            }),
            waitingSince: nullableResponseTimestamp.openapi({
              description:
                "When the customer started waiting for a reply, in ISO 8601 UTC",
              example: "2026-11-20T07:45:00.000Z",
            }),
            mine: z.boolean().openapi({
              description:
                "True when the conversation is assigned to the caller",
            }),
          }),
        )
        .openapi({
          description: "Up to 8 waiting conversations, longest waiting first",
        }),
    })
    .openapi({ description: "Support inbox" }),
  feedback: z
    .object({
      reviewStatusId: z.string().nullable().openapi({
        description: "ID of the default review status, if configured",
      }),
      reviewLast7d: z.number().int().nonnegative().openapi({
        description: "Unreviewed posts submitted in the last seven days",
        example: 5,
      }),
      oldestUnannouncedUpdate: nullableResponseTimestamp.openapi({
        description: "Oldest last edit among the unannounced posts",
      }),
      reviewCount: z.number().openapi({
        description:
          "Posts in the workspace's default status, where new posts start",
        example: 12,
      }),
      completeCount: z.number().openapi({
        description:
          "Posts in a `complete` status that no changelog entry links yet",
        example: 4,
      }),
      review: z.array(postItem).openapi({
        description:
          "Up to 8 posts in the default status, newest first. Empty when the workspace has no default status.",
      }),
      announce: z.array(postItem).openapi({
        description:
          "Up to 8 shipped posts not linked to any changelog entry, most recently updated first",
      }),
    })
    .openapi({ description: "Feedback waiting for review or announcement" }),
  momentum: z
    .array(
      z.object({
        postId: z.string().openapi({
          description: "Post ID",
          example: "post_01jd3k8m2q5r7t9v1w3x5y7z9c",
        }),
        title: z.string().openapi({
          description: "Post title",
          example: "Dark mode for the dashboard",
        }),
        votesPrevious7d: z.number().int().nonnegative().openapi({
          description: "Votes during the preceding seven days",
          example: 7,
        }),
        votesLast7d: z.number().openapi({
          description: "Votes cast on the post in the last 7 days",
          example: 19,
        }),
      }),
    )
    .openapi({
      description:
        "Up to 3 posts with the most votes in the last 7 days. Posts with no votes in that time are left out.",
    }),
  changelog: z
    .object({
      drafts: z
        .array(
          z.object({
            id: z.string().openapi({
              description: "Changelog entry ID",
              example: "changelog_01jd3k8m2q5r7t9v1w3x5y7z9d",
            }),
            title: z.string().openapi({
              description: "Entry title",
              example: "November improvements",
            }),
            status: z.enum(["draft", "scheduled"]).openapi({
              description:
                "`draft`: no publish time set. `scheduled`: set to publish at a future `publishedAt`.",
            }),
            publishedAt: nullableResponseTimestamp.openapi({
              description:
                "Scheduled publish time in ISO 8601 UTC. Null for a draft.",
              example: "2026-12-02T15:00:00.000Z",
            }),
          }),
        )
        .openapi({
          description:
            "Up to 2 unpublished or scheduled entries, most recently updated first",
        }),
    })
    .openapi({ description: "Changelog drafts" }),
  helpCenter: z
    .object({
      draftCount: z.number().openapi({
        description: "Unpublished help center articles",
        example: 5,
      }),
      drafts: z
        .array(
          z.object({
            id: z.string().openapi({
              description: "Article ID",
              example: "article_01jd3k8m2q5r7t9v1w3x5y7z9e",
            }),
            title: z.string().openapi({
              description: "Article title",
              example: "Setting up single sign-on",
            }),
          }),
        )
        .openapi({
          description:
            "Up to 2 unpublished articles, most recently updated first",
        }),
    })
    .openapi({ description: "Help center drafts" }),
  status: z
    .object({
      openIncidentCount: z.number().openapi({
        description:
          "Unresolved incidents on the status page. Scheduled maintenance is not counted.",
        example: 1,
      }),
      subscriberCount: z.number().openapi({
        description: "Active status page subscribers",
        example: 240,
      }),
    })
    .openapi({ description: "Status page" }),
});
