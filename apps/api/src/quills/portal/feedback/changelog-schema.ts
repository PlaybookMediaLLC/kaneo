// Zod schemas, with their OpenAPI metadata, for the customer changelog routes (portal and widget).
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { responseTimestamp, z } from "../../../openapi";
import { language } from "../translations";
import { STAGES } from "./viewer";

export const entry = z.object({
  id: z.string().openapi({
    description: "Changelog entry ID",
    example: "changelog_01m8rxmftrfzvv1waradcf35nv",
  }),
  title: z.string().openapi({
    description:
      "Entry title, in the reader's language when locale matched a version",
    example: "Dark mode is here",
  }),
  content: z.string().openapi({
    description:
      "Entry body as stored (not sanitized HTML), in the reader's language when locale matched a version",
    example: "You can now switch the dashboard to a dark theme.",
  }),
  locale: z.string().nullable().openapi({
    description:
      "The language of the version that a teammate wrote for the reader's `locale`; null for the entry's own text, the default language",
    example: "fr",
  }),
  publishedAt: responseTimestamp.openapi({
    description:
      "Date shown for the entry: its display date when set, else when it was published",
    example: "2026-11-30T14:05:00.000Z",
  }),
  featuredImageUrl: z.string().nullable().openapi({
    description:
      "Optional hero/cover image URL (http or https) for release cards and detail headers. Null when unset.",
    example: "https://cdn.example.com/releases/linear-sync.png",
  }),
  author: z
    .object({
      name: z.string().openapi({
        description: "Author's display name",
        example: "Alex Morgan",
      }),
      avatarUrl: z.string().nullable().openapi({
        description: "Author's avatar URL (http or https). Null: none.",
        example: "https://example.com/avatars/alex.png",
      }),
    })
    .nullable()
    .openapi({
      description: "The teammate who wrote the entry. Null when unknown.",
    }),
  categories: z
    .array(
      z.object({
        id: z.string().openapi({
          description: "Changelog category ID",
          example: "changelog_category_01m8rxmftrfzvv1wb6vk0vjdhc",
        }),
        name: z
          .string()
          .openapi({ description: "Category name", example: "New features" }),
        color: z.string().openapi({
          description: "Category color as a hex code",
          example: "#22c55e",
        }),
      }),
    )
    .openapi({ description: "The entry's categories, by category position" }),
  linkedPosts: z
    .array(
      z.object({
        id: z.string().openapi({
          description: "Post ID",
          example: "post_01m8rxmftqfzvv1w8t6rzanvpn",
        }),
        title: z.string().openapi({
          description: "Post title",
          example: "Dark mode for the dashboard",
        }),
        voteCount: z.number().optional().openapi({
          description:
            "Number of counted votes. Left out when the post's board hides vote counts.",
          example: 17,
        }),
        stage: z.enum(STAGES).nullable().openapi({
          description:
            "Public stage of the post's status. Null for a closed status.",
          example: "shipped",
        }),
        voters: z
          .array(
            z.object({
              name: z.string().openapi({
                description: "Voter display name",
                example: "Alex Morgan",
              }),
              avatarUrl: z.string().nullable().openapi({
                description: "Voter avatar URL (http or https). Null: none.",
                example: "https://example.com/avatars/alex.png",
              }),
            }),
          )
          .optional()
          .openapi({
            description:
              "Up to three sample voters for avatar stacks. Left out when the post's board hides vote counts.",
          }),
      }),
    )
    .openapi({
      description:
        "Feedback posts that the entry ships and that the caller may see, in the order they were linked",
    }),
  requesterCount: z.number().openapi({
    description:
      "Distinct people who voted on the linked posts that the caller may see, on boards that show vote counts",
  }),
  reactions: z
    .array(
      z.object({
        emoji: z
          .string()
          .openapi({ description: "Reaction emoji", example: "🎉" }),
        count: z.number().openapi({
          description:
            "Number of people who reacted with this emoji (test customers not counted)",
          example: 8,
        }),
        reacted: z.boolean().openapi({
          description: "Whether the caller reacted with this emoji",
        }),
      }),
    )
    .openapi({
      description: "Reactions on the entry, one entry per emoji, by emoji",
    }),
  unread: z.boolean().openapi({
    description:
      "Published after the caller last marked the changelog read. False without a profile.",
  }),
});

/** The reader's language for changelog versions: a BCP 47 tag, stored as its language. */
export const readerLocale = z
  .string()
  .trim()
  .max(35)
  .regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, "Use a BCP 47 language tag")
  .transform(language)
  .optional()
  .openapi({
    description:
      "The reader's language as a BCP 47 tag; only its language part is used. An entry with a version in this language returns it; others return their own text.",
    example: "fr-CA",
  });
