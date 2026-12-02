import { and, desc, eq, isNotNull } from "drizzle-orm";
import { isValidTypeId, type KbArticleId, type KbCategoryId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z } from "../../../../openapi";
import { principal } from "../../../../database/quills/schema/auth";
import {
  helpCenterArticles,
  helpCenterCategories,
  helpCenterRedirectRules,
} from "../../../../database/quills/schema/kb";
import { defineQuillsRoute } from "../../../framework/define-route";
import { DEFAULT_LOCALE, slug } from "../../help-center/shared";
import { normalize } from "../../help-center/redirect-rules";
import {
  articlePath,
  articlesByCategory,
  articleSummary,
  collectionPath,
  localeQuery,
  notFound,
  openHelpCenter,
  publicArticle,
  publicCategory,
  summaryOf,
  visibleArticle,
  visibleArticles,
  visibleCategories,
  visibleCategory,
  type Db,
  type PublicCategory,
  type Viewer,
} from "./visibility";

// Public help-center pages (portal audience, sign-in optional). A signed-in customer also sees
// the categories and articles gated to their segments. Every route answers 404 while the portal
// or the help-center module is off, or the private-portal gate denies the caller.

const query = z.object(localeQuery);
/** `{urlId}-{slug}`, the public URL form. The numeric ID decides; the slug is cosmetic. */
const idSlug = z
  .string()
  .max(220)
  .regex(/^\d{1,9}(-[a-z0-9-]*)?$/, "Use {urlId}-{slug}")
  .openapi({
    description:
      "{urlId}-{slug}, for example 12-getting-started. Only the numeric URL ID is used for the lookup; the slug can be stale or left out.",
    example: "12-getting-started",
  });
const urlIdOf = (value: string) => Number.parseInt(value, 10);
const missing = {
  404: "The help center or portal is off, the visitor fails the portal's access rules, the locale is not enabled, or the page is not visible to the visitor",
};

const categoryPage = z.object({
  canonicalPath: z.string().openapi({
    description:
      "Canonical help-center path of the collection page in the response locale",
    example: "/hc/en/collections/12-billing",
  }),
  category: publicCategory,
  articles: z.array(articleSummary).openapi({
    description:
      "Public articles filed directly in the category, in page order, at most 100",
  }),
  subcategories: z
    .array(
      publicCategory.extend({
        articles: z.array(articleSummary).openapi({
          description:
            "Public articles filed directly in the subcategory, in page order, at most 100",
        }),
      }),
    )
    .openapi({
      description: "Public direct subcategories, each with its public articles",
    }),
  categories: z.array(publicCategory).openapi({
    description: "Every public category, for navigation and breadcrumbs",
  }),
});

async function pageOf(
  db: Db,
  viewer: Viewer,
  find: (category: PublicCategory) => boolean,
) {
  const categories = await visibleCategories(db, viewer);
  const category = categories.find(find);
  if (!category) throw notFound("Category");
  const subcategories = categories.filter((c) => c.parentId === category.id);
  const articles = await articlesByCategory(db, viewer, [
    category.id,
    ...subcategories.map((c) => c.id),
  ]);
  return {
    canonicalPath: category.path,
    category,
    articles: articles.get(category.id) ?? [],
    subcategories: subcategories.map((sub) => ({
      ...sub,
      articles: articles.get(sub.id) ?? [],
    })),
    categories,
  };
}

const home = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/hc",
  operationId: "getQuillsPublicHelpCenter",
  summary: "Get the public help-center home page",
  description:
    "Gets everything the help-center home page shows: homepage text in the locale, header links, search engine settings, the public categories and the six most-viewed public articles. Anyone can call it, signed in or not, when the portal and its help center are on and the visitor passes the portal's access rules. A signed-in customer also sees categories and articles limited to their segments; drafts and scheduled articles never show. In an additional locale, only categories with a translated name and articles with a published translation appear.",
  action: "read",
  query,
  response: z.object({
    locale: z.string().openapi({
      description: "The locale of the response",
      example: "en",
    }),
    locales: z.array(z.string()).openapi({
      description:
        "Every locale the help center offers, the default `en` first",
      example: ["en", "fr"],
    }),
    homepageTitle: z.string().openapi({
      description:
        "Homepage heading in the locale, or the default-locale heading when the locale has none",
      example: "How can we help?",
    }),
    homepageDescription: z.string().openapi({
      description:
        "Homepage text in the locale, or the default-locale text when the locale has none",
      example: "Search our knowledge base or browse by category",
    }),
    searchPlaceholder: z.string().nullable().openapi({
      description:
        "Search box placeholder for an additional locale; null in the default locale or when not set",
      example: null,
    }),
    headerLinks: z
      .array(
        z.object({
          label: z
            .string()
            .openapi({ description: "Link text", example: "Status" }),
          url: z.string().openapi({
            description: "Absolute http(s) URL or a path starting with `/`",
            example: "https://status.example.com",
          }),
        }),
      )
      .openapi({ description: "Header links, in display order" }),
    seo: z
      .object({
        metaDescription: z.string().openapi({
          description: "Meta description for the home page; empty when not set",
          example: "Guides and answers for Acme customers",
        }),
        indexable: z.boolean().openapi({
          description: "Whether search engines may index the help center",
        }),
        structuredDataEnabled: z.boolean().openapi({
          description:
            "Whether pages should include structured data for search engines",
        }),
      })
      .openapi({ description: "Search engine settings for the page" }),
    categories: z.array(publicCategory).openapi({
      description:
        "Public categories with at least one public article, flat and sorted by position (use `parentId` to nest)",
    }),
    popular: z.array(articleSummary).openapi({
      description: "Up to six public articles, most viewed first",
    }),
  }),
  responseDescription: "The home page",
  errors: missing,
  handler: async ({ db, caller, query }) => {
    const viewer = await openHelpCenter(db, caller, "portal", query.locale);
    const { config } = viewer;
    const chrome =
      viewer.locale === DEFAULT_LOCALE
        ? undefined
        : config.locales.chrome[viewer.locale];
    const popular = await visibleArticles(db, viewer, {
      orderBy: [
        desc(helpCenterArticles.viewCount),
        desc(helpCenterArticles.publishedAt),
      ],
      limit: 6,
    });
    return {
      locale: viewer.locale,
      locales: [DEFAULT_LOCALE, ...config.locales.additional],
      homepageTitle: chrome?.homepageTitle || config.homepageTitle,
      homepageDescription:
        chrome?.homepageDescription || config.homepageDescription,
      searchPlaceholder: chrome?.searchPlaceholder || null,
      headerLinks: config.headerLinks.map(({ label, url }) => ({ label, url })),
      seo: {
        metaDescription: config.seo.metaDescription,
        indexable: config.seo.indexable,
        structuredDataEnabled: config.seo.structuredDataEnabled,
      },
      categories: await visibleCategories(db, viewer),
      popular: popular.map(summaryOf),
    };
  },
});

const bySlug = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/hc/categories/{categorySlug}",
  operationId: "getQuillsPublicHelpCenterCategory",
  summary: "Get a public help-center category page by slug",
  description:
    "Gets a category page by slug: the category, its public articles, its public subcategories with their articles, and every public category for navigation. `canonicalPath` is the collection URL, which uses the stable numeric ID. Only categories with at least one public article are found. Anyone can call it, under the same portal access and segment rules as the home page.",
  action: "read",
  params: z.object({
    categorySlug: slug.openapi({
      description: "URL slug of the category",
      example: "billing",
    }),
  }),
  query,
  response: categoryPage,
  responseDescription: "The category page",
  errors: missing,
  handler: async ({ db, caller, params, query }) =>
    pageOf(
      db,
      await openHelpCenter(db, caller, "portal", query.locale),
      (category) => category.slug === params.categorySlug,
    ),
});

const collection = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/hc/collections/{idSlug}",
  operationId: "getQuillsPublicHelpCenterCollection",
  summary: "Get a public help-center collection page",
  description:
    "Gets the same page as `getQuillsPublicHelpCenterCategory`, looked up by the stable numeric URL ID. Only categories with at least one public article are found. Anyone can call it, under the same portal access and segment rules as the home page.",
  action: "read",
  params: z.object({ idSlug }),
  query,
  response: categoryPage,
  responseDescription: "The collection page",
  errors: missing,
  handler: async ({ db, caller, params, query }) =>
    pageOf(
      db,
      await openHelpCenter(db, caller, "portal", query.locale),
      (category) => category.urlId === urlIdOf(params.idSlug),
    ),
});

const articlePage = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/hc/articles/{idSlug}",
  operationId: "getQuillsPublicHelpCenterArticle",
  summary: "Get a public help-center article page",
  description:
    "Gets an article page by numeric URL ID: the article with its Markdown body in the locale, the public articles of its category and every public category. Helpfulness counts are not public. In an additional locale, an article without a published translation is not found. Anyone can call it, under the same portal access and segment rules as the home page.",
  action: "read",
  params: z.object({ idSlug }),
  query,
  response: z.object({
    canonicalPath: z.string().openapi({
      description:
        "Canonical help-center path of the article page in the response locale",
      example: "/hc/en/articles/42-reset-your-password",
    }),
    article: publicArticle,
    articles: z.array(articleSummary).openapi({
      description: "Public articles of the same category, this one included",
    }),
    categories: z.array(publicCategory).openapi({
      description: "Every public category, for navigation and breadcrumbs",
    }),
  }),
  responseDescription: "The article page",
  errors: missing,
  handler: async ({ db, caller, params, query }) => {
    const viewer = await openHelpCenter(db, caller, "portal", query.locale);
    const [article] = await visibleArticles(db, viewer, {
      where: eq(helpCenterArticles.urlId, urlIdOf(params.idSlug)),
      limit: 1,
      content: true,
    });
    if (!article) throw notFound("Article");
    const siblings = await articlesByCategory(db, viewer, [
      article.category.id,
    ]);
    return {
      canonicalPath: article.path,
      article,
      articles: siblings.get(article.category.id) ?? [],
      categories: await visibleCategories(db, viewer),
    };
  },
});

const categoryArticles = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/hc/categories/{categoryId}/articles",
  operationId: "listQuillsPublicHelpCenterCategoryArticles",
  summary: "List the public articles of a category",
  description:
    "Lists the public articles filed directly in a public category, at most 100, in page order (position, then publish time). Subcategories are not included. Anyone can call it, under the same portal access and segment rules as the home page.",
  action: "read",
  params: z.object({
    categoryId: flexibleToTypeIdSchema("kb_category").openapi({
      description: "Category ID: a `kb_category_` TypeID or its UUID",
      example: "kb_category_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
  }),
  query,
  response: z.object({
    articles: z.array(articleSummary).openapi({
      description: "Public articles of the category, in page order",
    }),
  }),
  responseDescription: "The category's public articles",
  errors: missing,
  handler: async ({ db, caller, params, query }) => {
    const viewer = await openHelpCenter(db, caller, "portal", query.locale);
    const [found] = await db
      .select({ id: helpCenterCategories.id })
      .from(helpCenterCategories)
      .where(
        and(
          eq(helpCenterCategories.id, params.categoryId),
          visibleCategory(viewer.segmentIds),
        ),
      );
    if (!found) throw notFound("Category");
    const articles = await articlesByCategory(db, viewer, [found.id]);
    return { articles: articles.get(found.id) ?? [] };
  },
});

const editors = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/hc/editors",
  operationId: "listQuillsPublicHelpCenterEditors",
  summary: "List the teammates who wrote each category's public articles",
  description:
    "Lists, for each category, the names of up to three teammates who wrote its public articles, most recently published first. Names only; only public articles in the default locale count, and categories without a named author are left out. Anyone can call it, under the same portal access and segment rules as the home page.",
  action: "read",
  response: z.object({
    categories: z
      .array(
        z.object({
          categoryId: z.string().openapi({
            description: "Category ID",
            example: "kb_category_01jd3k8m2q5r7t9v1w3x5y7z9a",
          }),
          names: z.array(z.string()).openapi({
            description:
              "Display names of up to three authors, most recently published first",
            example: ["Ada Park", "Sam Rivera"],
          }),
        }),
      )
      .openapi({
        description: "Categories that have at least one named author",
      }),
  }),
  responseDescription: "Authors by category",
  errors: {
    404: "The help center or portal is off, or the visitor fails the portal's access rules",
  },
  handler: async ({ db, caller }) => {
    const viewer = await openHelpCenter(db, caller, "portal", undefined);
    // ponytail: newest 2,000 public articles; aggregate in SQL if one help center outgrows that.
    const rows = await db
      .select({
        categoryId: helpCenterArticles.categoryId,
        name: principal.displayName,
      })
      .from(helpCenterArticles)
      .innerJoin(
        helpCenterCategories,
        eq(helpCenterCategories.id, helpCenterArticles.categoryId),
      )
      .innerJoin(
        principal,
        and(
          eq(principal.id, helpCenterArticles.principalId),
          isNotNull(principal.kaneoUserId),
        ),
      )
      .where(visibleArticle(viewer.segmentIds))
      .orderBy(desc(helpCenterArticles.publishedAt))
      .limit(2000);
    const names = new Map<string, Set<string>>();
    for (const row of rows) {
      const set = names.get(row.categoryId) ?? new Set<string>();
      if (row.name && set.size < 3) set.add(row.name);
      names.set(row.categoryId, set);
    }
    return {
      categories: [...names]
        .filter(([, set]) => set.size)
        .map(([categoryId, set]) => ({ categoryId, names: [...set] })),
    };
  },
});

const redirect = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/hc/redirect",
  operationId: "resolveQuillsPublicHelpCenterRedirect",
  summary: "Look up the redirect rule for an unmatched help-center path",
  description:
    "Looks up the redirect rule for a help-center path that matched no page and returns the default-locale path of its target, or null when no rule matches or the target is not visible to the visitor. The path is normalized the same way rules are (repeated slashes collapsed, trailing slash dropped). Anyone can call it, under the same portal access and segment rules as the home page.",
  action: "read",
  query: z.object({
    path: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .refine((value) => value.startsWith("/"), "Path must start with /")
      .openapi({
        description: "The unmatched help-center path, starting with `/`",
        example: "/kb/old-password-guide",
      }),
  }),
  response: z.object({
    target: z.string().nullable().openapi({
      description:
        "Canonical default-locale path to redirect to; null when there is nothing to redirect to",
      example: "/hc/en/articles/42-reset-your-password",
    }),
  }),
  responseDescription: "The redirect target",
  errors: {
    404: "The help center or portal is off, or the visitor fails the portal's access rules",
  },
  handler: async ({ db, caller, query }) => {
    const viewer = await openHelpCenter(db, caller, "portal", undefined);
    const [rule] = await db
      .select({
        targetType: helpCenterRedirectRules.targetType,
        targetId: helpCenterRedirectRules.targetId,
      })
      .from(helpCenterRedirectRules)
      .where(eq(helpCenterRedirectRules.path, normalize(query.path)));
    if (
      rule?.targetType === "article" &&
      isValidTypeId(rule.targetId, "article")
    ) {
      const [article] = await db
        .select({
          urlId: helpCenterArticles.urlId,
          slug: helpCenterArticles.slug,
        })
        .from(helpCenterArticles)
        .innerJoin(
          helpCenterCategories,
          eq(helpCenterCategories.id, helpCenterArticles.categoryId),
        )
        .where(
          and(
            eq(helpCenterArticles.id, rule.targetId as KbArticleId),
            visibleArticle(viewer.segmentIds),
          ),
        );
      if (article)
        return {
          target: articlePath(DEFAULT_LOCALE, article.urlId, article.slug),
        };
    }
    if (
      rule?.targetType === "category" &&
      isValidTypeId(rule.targetId, "kb_category")
    ) {
      const [category] = await db
        .select({
          urlId: helpCenterCategories.urlId,
          slug: helpCenterCategories.slug,
        })
        .from(helpCenterCategories)
        .where(
          and(
            eq(helpCenterCategories.id, rule.targetId as KbCategoryId),
            visibleCategory(viewer.segmentIds),
          ),
        );
      if (category)
        return {
          target: collectionPath(DEFAULT_LOCALE, category.urlId, category.slug),
        };
    }
    return { target: null };
  },
});

export default apiRouter()
  .openapi(...home)
  .openapi(...bySlug)
  .openapi(...collection)
  .openapi(...articlePage)
  .openapi(...categoryArticles)
  .openapi(...editors)
  .openapi(...redirect);
