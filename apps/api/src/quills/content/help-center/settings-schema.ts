// Zod schemas of the help-center settings routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { z } from "../../../openapi";
import { DEFAULT_LOCALE, locale } from "./shared";

export const chromeFields = {
  homepageTitle: z.string().trim().max(200).openapi({
    description:
      "Homepage heading in this locale, trimmed, up to 200 characters",
    example: "Comment pouvons-nous vous aider ?",
  }),
  homepageDescription: z.string().trim().max(500).openapi({
    description:
      "Homepage text under the heading in this locale, trimmed, up to 500 characters",
    example:
      "Cherchez dans notre base de connaissances ou parcourez les catégories",
  }),
  searchPlaceholder: z.string().trim().max(200).openapi({
    description:
      "Placeholder text of the search box in this locale, trimmed, up to 200 characters",
    example: "Rechercher des articles",
  }),
};

export const response = z
  .object({
    homepageTitle: z.string().openapi({
      description:
        'Homepage heading in the default locale. Defaults to "How can we help?".',
      example: "How can we help?",
    }),
    homepageDescription: z.string().openapi({
      description:
        'Homepage text under the heading in the default locale. Defaults to "Search our knowledge base or browse by category".',
      example: "Search our knowledge base or browse by category",
    }),
    headerLinks: z
      .array(
        z.object({
          label: z.string().openapi({
            description: "Link text",
            example: "Status",
          }),
          url: z.string().openapi({
            description: "Absolute http(s) URL or a path starting with `/`",
            example: "https://status.example.com",
          }),
        }),
      )
      .openapi({
        description: "Links in the public help-center header, in display order",
      }),
    locales: z
      .object({
        default: z.string().openapi({
          description: "The default locale, always `en`",
          example: "en",
        }),
        additional: z.array(z.string()).openapi({
          description:
            "Enabled locales besides the default, in the order they were enabled",
          example: ["fr", "pt-br"],
        }),
        chrome: z
          .array(
            z.object({
              locale: z.string().openapi({
                description: "An enabled additional locale",
                example: "fr",
              }),
              homepageTitle: z.string().openapi({
                description:
                  "Homepage heading in this locale; empty when not set",
                example: "Comment pouvons-nous vous aider ?",
              }),
              homepageDescription: z.string().openapi({
                description: "Homepage text in this locale; empty when not set",
                example:
                  "Cherchez dans notre base de connaissances ou parcourez les catégories",
              }),
              searchPlaceholder: z.string().openapi({
                description:
                  "Search box placeholder in this locale; empty when not set",
                example: "Rechercher des articles",
              }),
            }),
          )
          .openapi({
            description:
              "Homepage text for each enabled additional locale, in the order of `additional`",
          }),
      })
      .openapi({ description: "Languages the public help center offers" }),
    autoTranslate: z
      .object({
        enabled: z.boolean().openapi({
          description:
            "Whether publishing an article asks a background worker to write draft AI translations into the additional locales after the request. Needs AI to be configured on the instance. Defaults to false.",
        }),
        protectedTerms: z.array(z.string()).openapi({
          description:
            "Terms that AI translation keeps as written, such as product names",
          example: ["Acme Sync"],
        }),
      })
      .openapi({ description: "AI translation of published articles" }),
    seo: z
      .object({
        metaDescription: z.string().openapi({
          description:
            "Meta description for the help-center homepage; empty when not set",
          example: "Guides and answers for Acme customers",
        }),
        sitemapEnabled: z.boolean().openapi({
          description:
            "Whether the public sitemap is served. It also needs `indexable`. Defaults to true; this API cannot change it.",
        }),
        structuredDataEnabled: z.boolean().openapi({
          description:
            "Whether public pages tell the web client to add structured data for search engines. Defaults to true.",
        }),
        indexable: z.boolean().openapi({
          description:
            "Whether search engines may index the help center. False also turns off the sitemap. Defaults to true.",
        }),
      })
      .openapi({ description: "Search engine settings" }),
  })
  .openapi("QuillsHelpCenterSettings");

export const additionalLocale = locale
  .refine(
    (code) => code !== DEFAULT_LOCALE,
    "The default locale is always enabled",
  )
  .openapi({
    description:
      "An additional help-center locale code in lowercase; `en`, the default locale, is always enabled and is refused here",
    example: "fr",
  });
