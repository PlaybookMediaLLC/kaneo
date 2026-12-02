// Response schema of the embed preview route: one card per record kind, with its OpenAPI metadata.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { nullableResponseTimestamp, z } from "../../openapi";

const card = z.object({
  title: z.string().openapi({
    description: "Title of the post, changelog entry, article or ticket.",
    example: "Export conversations to CSV",
  }),
  url: z.string().nullable().openapi({
    description:
      "Link to the record's portal page. Null for a ticket without a support conversation.",
    example:
      "https://app.example.com/portal/cfklow33tpuxgpxko9nxqllg/posts/post_01m8rzgvbkeh787gg7n4dxh1eg",
  }),
});
export const response = z.object({
  unavailable: z.boolean().openapi({
    description:
      "Whether the record is unavailable: missing, or not visible to the caller. When true, every card is null.",
    example: false,
  }),
  post: card
    .extend({
      postId: z.string().openapi({
        description: "ID of the post.",
        example: "post_01m8rzgvbkeh787gg7n4dxh1eg",
      }),
      excerpt: z.string().nullable().openapi({
        description:
          "Start of the post's body, on one line and cut to 140 characters with a trailing `…`. Null when the body is empty.",
        example: "Dana needs a monthly CSV export of all conversations.",
      }),
      voteCount: z.number().openapi({
        description: "Number of votes on the post.",
        example: 24,
      }),
      statusName: z.string().nullable().openapi({
        description:
          "Name of the post's status. Null when it has none or the status was deleted.",
        example: "Planned",
      }),
      statusColor: z.string().nullable().openapi({
        description:
          "Color of the post's status, as stored (a hex code). Null when the post has no live status.",
        example: "#3b82f6",
      }),
      boardName: z.string().openapi({
        description: "Name of the post's board.",
        example: "Feature requests",
      }),
      boardSlug: z.string().openapi({
        description: "URL slug of the post's board.",
        example: "feature-requests",
      }),
      createdAt: nullableResponseTimestamp.openapi({
        description: "Time the post was created, in ISO 8601 UTC.",
        example: "2026-02-03T15:20:00.000Z",
      }),
    })
    .nullable()
    .openapi({
      description:
        "Post card, when `kind` is `post` and the post is available. Null otherwise.",
    }),
  changelog: card
    .extend({
      entryId: z.string().openapi({
        description: "ID of the changelog entry.",
        example: "changelog_01m8rzgvbkeh787ggem6sxnwd6",
      }),
      publishedAt: nullableResponseTimestamp.openapi({
        description:
          "Date shown for the entry, in ISO 8601 UTC: its display date when set, else its publish time.",
        example: "2026-03-10T12:00:00.000Z",
      }),
    })
    .nullable()
    .openapi({
      description:
        "Changelog entry card, when `kind` is `changelog` and the entry is available. Null otherwise.",
    }),
  article: card
    .extend({
      articleId: z.string().openapi({
        description: "ID of the help-center article.",
        example: "article_01m8rzgvbkeh787ggqabcer0dp",
      }),
      slug: z.string().openapi({
        description: "URL slug of the article.",
        example: "reset-your-password",
      }),
      excerpt: z.string().nullable().openapi({
        description:
          "The article's description, else the start of its content, on one line and cut to 140 characters with a trailing `…`. Null when both are empty.",
        example: "Steps to reset a forgotten password from the sign-in page.",
      }),
      categorySlug: z.string().openapi({
        description: "URL slug of the article's category.",
        example: "account",
      }),
    })
    .nullable()
    .openapi({
      description:
        "Help-center article card, when `kind` is `article` and the article is available. Null otherwise.",
    }),
  ticket: card
    .extend({
      ticketId: z.string().openapi({
        description: "ID of the ticket.",
        example: "ticket_01m8rxs1h9fk3s7qpjpm85d8v4",
      }),
      conversationId: z.string().nullable().openapi({
        description:
          "ID of the support conversation paired with the ticket, which `url` opens. Null when there's none.",
        example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
      }),
      reference: z.string().openapi({
        description: "Ticket number with a leading `#`.",
        example: "#1042",
      }),
      stageLabel: z.string().nullable().openapi({
        description:
          "Label of the ticket's public stage, as the workspace names it (for example `Received`, `In progress`, `Awaiting your reply` or `Resolved`). Null when its status has no public stage.",
        example: "In progress",
      }),
      createdAt: nullableResponseTimestamp.openapi({
        description: "Time the ticket was created, in ISO 8601 UTC.",
        example: "2026-03-12T08:45:00.000Z",
      }),
    })
    .nullable()
    .openapi({
      description:
        "Ticket card, when `kind` is `ticket` and the ticket is available to the caller. Null otherwise.",
    }),
});
