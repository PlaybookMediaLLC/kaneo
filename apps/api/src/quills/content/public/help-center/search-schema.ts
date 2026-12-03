// Zod schemas of the public help-center search route.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { z } from "../../../../openapi";
import { uiLocale } from "./visibility";

export const searchBody = z.object({
  query: z.string().trim().min(1).max(200).openapi({
    description:
      "What the visitor typed, trimmed, up to 200 characters. Web-search syntax works; matching also covers word prefixes, close spellings in titles and the workspace's synonyms.",
    example: "reset pasword",
  }),
  locale: uiLocale,
  limit: z.number().int().min(1).max(20).default(10).openapi({
    description: "Maximum number of articles to return",
    example: 10,
  }),
  record: z.boolean().default(true).openapi({
    description:
      "false: leave the search out of the help-center analytics, for suggestions while typing",
  }),
});

export const searchHit = z
  .object({
    id: z.string().openapi({
      description: "Article ID",
      example: "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
    }),
    urlId: z.number().openapi({
      description: "Public numeric ID of the article in help-center URLs",
      example: 42,
    }),
    slug: z.string().openapi({
      description: "URL slug of the article",
      example: "reset-your-password",
    }),
    title: z.string().openapi({
      description: "Title in the response locale",
      example: "Reset your password",
    }),
    description: z.string().nullable().openapi({
      description: "Short summary in the response locale; null when empty",
      example: "Get back into your account in two minutes",
    }),
    snippet: z.string().openapi({
      description: "The first 200 characters of the Markdown body",
      example: "## Steps\n\n1. Open **Sign in**.",
    }),
    path: z.string().openapi({
      description:
        "Help-center path of the article page in the response locale",
      example: "/hc/en/articles/42-reset-your-password",
    }),
    category: z
      .object({
        id: z.string().openapi({
          description: "Category ID",
          example: "kb_category_01jd3k8m2q5r7t9v1w3x5y7z9a",
        }),
        slug: z.string().openapi({
          description: "URL slug of the category",
          example: "account",
        }),
        name: z.string().openapi({
          description:
            "Category name in the response locale, or the default name when it has no translation",
          example: "Account",
        }),
      })
      .openapi({ description: "The category the article is filed in" }),
  })
  .openapi("QuillsPublicHelpCenterSearchHit");
