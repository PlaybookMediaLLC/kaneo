import { apiRouter, z, type BaseVariables } from "../../../openapi";
import { defineQuillsRoute } from "../../framework/define-route";
import { someField } from "../../feedback/schemas";
import { defined } from "../../settings/area";
import {
  DEFAULT_LOCALE,
  locale,
  notFound,
  readConfig,
  writeConfig,
  type HelpCenterConfig,
} from "./shared";

// Stored in settings.help_center_config, as in Quackback. The custom domain belongs to
// another phase: these routes never read or write it, and a write keeps it as stored.

const chromeFields = {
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
const response = z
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

const view = (config: HelpCenterConfig): z.input<typeof response> => ({
  homepageTitle: config.homepageTitle,
  homepageDescription: config.homepageDescription,
  headerLinks: config.headerLinks.map(({ label, url }) => ({ label, url })),
  locales: {
    default: DEFAULT_LOCALE,
    additional: config.locales.additional,
    chrome: config.locales.additional.map((code) => ({
      locale: code,
      homepageTitle: config.locales.chrome[code]?.homepageTitle ?? "",
      homepageDescription:
        config.locales.chrome[code]?.homepageDescription ?? "",
      searchPlaceholder: config.locales.chrome[code]?.searchPlaceholder ?? "",
    })),
  },
  autoTranslate: {
    enabled: config.autoTranslate.enabled,
    protectedTerms: config.autoTranslate.protectedTerms,
  },
  seo: {
    metaDescription: config.seo.metaDescription,
    sitemapEnabled: config.seo.sitemapEnabled,
    structuredDataEnabled: config.seo.structuredDataEnabled,
    indexable: config.seo.indexable,
  },
});
const errors = {
  409: "The stored help-center settings are not a JSON object; nothing was changed",
};
const changeEvent = (change: string, code?: string) => ({
  type: "settings.help_center_updated" as const,
  entityType: "settings" as const,
  entityId: "help_center",
  payload: (code ? { change, locale: code } : { change }) as Record<
    string,
    string
  >,
});
const additionalLocale = locale
  .refine(
    (code) => code !== DEFAULT_LOCALE,
    "The default locale is always enabled",
  )
  .openapi({
    description:
      "An additional help-center locale code in lowercase; `en`, the default locale, is always enabled and is refused here",
    example: "fr",
  });

const getSettings = defineQuillsRoute({
  method: "get",
  path: "/help-center/settings",
  operationId: "getQuillsHelpCenterSettings",
  summary: "Get help-center settings",
  description:
    "Gets the help-center homepage text, header links, locales, auto-translate and search engine settings. Each value that was never set, or is stored in an invalid form, reads as its default. Requires the `quills:read` permission.",
  action: "read",
  response,
  responseDescription: "Help-center settings with defaults applied",
  handler: async ({ db }) => view(await readConfig(db)),
});

const updateSettings = defineQuillsRoute({
  method: "patch",
  path: "/help-center/settings",
  operationId: "updateQuillsHelpCenterSettings",
  summary: "Update help-center homepage, header links, SEO and auto-translate",
  description:
    "Changes the fields that are sent; send at least one. `headerLinks` replaces the stored list. Fields inside `seo` and `autoTranslate` merge over the stored values. Locales and the custom domain are not changed here. Records a `settings.help_center_updated` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z
    .object({
      homepageTitle: z.string().trim().min(1).max(200).optional().openapi({
        description:
          "Homepage heading in the default locale, trimmed, 1 to 200 characters",
        example: "How can we help?",
      }),
      homepageDescription: z.string().trim().max(500).optional().openapi({
        description:
          "Homepage text under the heading in the default locale, trimmed, up to 500 characters",
        example: "Search our knowledge base or browse by category",
      }),
      headerLinks: z
        .array(
          z.object({
            label: z.string().trim().min(1).max(60).openapi({
              description: "Link text, trimmed, 1 to 60 characters",
              example: "Status",
            }),
            url: z
              .string()
              .min(1)
              .max(500)
              .refine(
                (url) => url.startsWith("/") || /^https?:\/\//i.test(url),
                "URL must be an absolute http(s) URL or start with /",
              )
              .openapi({
                description:
                  "Absolute http(s) URL or a path starting with `/`, up to 500 characters",
                example: "https://status.example.com",
              }),
          }),
        )
        .max(3)
        .optional()
        .openapi({
          description:
            "The complete list of header links, up to 3, in display order. An empty array removes them all.",
        }),
      seo: z
        .object({
          metaDescription: z.string().max(500).optional().openapi({
            description:
              "Meta description for the help-center homepage, up to 500 characters; an empty string clears it",
            example: "Guides and answers for Acme customers",
          }),
          structuredDataEnabled: z.boolean().optional().openapi({
            description:
              "Whether public pages ask for structured data for search engines",
          }),
          indexable: z.boolean().optional().openapi({
            description:
              "Whether search engines may index the help center; false also turns off the sitemap",
          }),
        })
        .optional()
        .openapi({
          description:
            "Search engine settings to change; fields left out keep their values",
        }),
      autoTranslate: z
        .object({
          enabled: z.boolean().optional().openapi({
            description:
              "Whether publishing an article asks for draft AI translations into the additional locales",
          }),
          protectedTerms: z
            .array(z.string().trim().min(1).max(100))
            .max(100)
            .optional()
            .openapi({
              description:
                "The complete list of terms that AI translation keeps as written, up to 100 terms of up to 100 characters",
              example: ["Acme Sync"],
            }),
        })
        .optional()
        .openapi({
          description:
            "Auto-translate settings to change; fields left out keep their values",
        }),
    })
    .refine(someField, "Change at least one field"),
  response,
  responseDescription: "The updated settings",
  errors,
  event: () => changeEvent("settings"),
  handler: async ({ db, body }) =>
    view(
      await writeConfig(db, (config) =>
        defined({
          homepageTitle: body.homepageTitle,
          homepageDescription: body.homepageDescription,
          headerLinks: body.headerLinks?.map(({ label, url }) => ({
            label,
            url,
          })),
          seo: body.seo && {
            ...config.seo,
            ...defined({
              metaDescription: body.seo.metaDescription,
              structuredDataEnabled: body.seo.structuredDataEnabled,
              indexable: body.seo.indexable,
            }),
          },
          autoTranslate: body.autoTranslate && {
            ...config.autoTranslate,
            ...defined({
              enabled: body.autoTranslate.enabled,
              protectedTerms: body.autoTranslate.protectedTerms,
            }),
          },
        }),
      ),
    ),
});

const enableLocale = defineQuillsRoute({
  method: "put",
  path: "/help-center/settings/locales",
  operationId: "enableQuillsHelpCenterLocale",
  summary: "Enable an additional help-center locale with its homepage text",
  description:
    "Adds a locale to the public help center with its homepage text; a homepage title is required. Enabling a locale that is already enabled replaces its text. Translations kept from an earlier enable show again. Records a `settings.help_center_updated` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    locale: additionalLocale,
    chrome: z
      .object({
        ...chromeFields,
        homepageTitle: chromeFields.homepageTitle.min(1),
      })
      .openapi({
        description:
          "Homepage text in the locale; it replaces any stored text for the locale",
      }),
  }),
  response,
  responseDescription: "The updated settings",
  errors,
  event: ({ body }) => changeEvent("locale_enabled", body.locale),
  handler: async ({ db, body }) =>
    view(
      await writeConfig(db, (config) => ({
        locales: {
          ...config.locales,
          additional: config.locales.additional.includes(body.locale)
            ? config.locales.additional
            : [...config.locales.additional, body.locale],
          chrome: {
            ...config.locales.chrome,
            [body.locale]: {
              homepageTitle: body.chrome.homepageTitle,
              homepageDescription: body.chrome.homepageDescription,
              searchPlaceholder: body.chrome.searchPlaceholder,
            },
          },
        },
      })),
    ),
});

const updateLocaleChrome = defineQuillsRoute({
  method: "patch",
  path: "/help-center/settings/locales",
  operationId: "updateQuillsHelpCenterLocaleChrome",
  summary: "Update the homepage text of an enabled help-center locale",
  description:
    "Changes the homepage text fields that are sent for one enabled additional locale; send at least one. Records a `settings.help_center_updated` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    locale: additionalLocale,
    chrome: z
      .object({
        homepageTitle: chromeFields.homepageTitle.optional(),
        homepageDescription: chromeFields.homepageDescription.optional(),
        searchPlaceholder: chromeFields.searchPlaceholder.optional(),
      })
      .refine(someField, "Change at least one field")
      .openapi({
        description:
          "Homepage text to change; fields left out keep their values",
      }),
  }),
  response,
  responseDescription: "The updated settings",
  errors: { ...errors, 404: "The locale is not enabled" },
  event: ({ body }) => changeEvent("locale_updated", body.locale),
  handler: async ({ db, body }) =>
    view(
      await writeConfig(db, (config) => {
        if (!config.locales.additional.includes(body.locale))
          throw notFound("Enabled locale");
        const current = config.locales.chrome[body.locale] ?? {
          homepageTitle: "",
          homepageDescription: "",
          searchPlaceholder: "",
        };
        return {
          locales: {
            ...config.locales,
            chrome: {
              ...config.locales.chrome,
              [body.locale]: { ...current, ...defined(body.chrome) },
            },
          },
        };
      }),
    ),
});

const disableLocale = defineQuillsRoute({
  method: "delete",
  path: "/help-center/settings/locales",
  operationId: "disableQuillsHelpCenterLocale",
  summary: "Disable an additional help-center locale",
  description:
    "Removes a locale from the public help center, so its pages stop answering. Its translations and homepage text are kept for a later re-enable. Records a `settings.help_center_updated` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  query: z.object({ locale: additionalLocale }),
  response,
  responseDescription: "The updated settings",
  errors: { ...errors, 404: "The locale is not enabled" },
  event: ({ query }) => changeEvent("locale_disabled", query.locale),
  handler: async ({ db, query }) =>
    view(
      await writeConfig(db, (config) => {
        if (!config.locales.additional.includes(query.locale))
          throw notFound("Enabled locale");
        return {
          locales: {
            ...config.locales,
            additional: config.locales.additional.filter(
              (code) => code !== query.locale,
            ),
          },
        };
      }),
    ),
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getSettings)
  .openapi(...updateSettings)
  .openapi(...enableLocale)
  .openapi(...updateLocaleChrome)
  .openapi(...disableLocale);
