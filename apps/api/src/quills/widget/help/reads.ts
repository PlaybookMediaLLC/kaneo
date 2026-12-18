import { productRoute, productSelector } from "../../products/model";
import { and, eq } from "drizzle-orm";
import { isValidTypeId, type KbArticleId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z } from "../../../openapi";
import {
  helpCenterArticleFeedback,
  helpCenterArticles,
  helpCenterCategories,
} from "../../../database/quills/schema/kb";
import { defineQuillsRoute } from "../../framework/define-route";
import { DEFAULT_LOCALE } from "../../content/help-center/shared";
import {
  articleSummary,
  uiLocale,
  notFound,
  openHelpCenter,
  publicArticle,
  publicCategory,
  summaryOf,
  visibleArticles,
  visibleCategories,
  visibleCategory,
} from "../../content/public/help-center/visibility";

// Widget help reads (widget audience; a widget session is optional). The help-center module and
// the widget must be on; the portal switch does not apply. An identified visitor also sees the
// content gated to their segments. A locale that is not enabled reads the default locale, as the
// widget sends its own UI locale.

const missing = {
  404: "The help center or widget is off, the caller may not open a private portal, or the category or article is not visible",
};
const localeField = z.string().openapi({
  description:
    "The help center locale the content is in: the requested locale when enabled, else the default locale",
  example: "en",
});

const categories = defineQuillsRoute({
  audience: "widget",
  signIn: "if-present",
  method: "get",
  path: "/widget/help/categories",
  operationId: "listQuillsWidgetHelpCategories",
  summary: "List the help categories for the widget",
  description:
    "Lists the public help categories the caller may see, with article counts. Works without a widget session; send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>` to also see content gated to an identified visitor's segments. Needs the help center module and the widget on, and a private portal must admit the caller.",
  action: "read",
  query: z.object({ locale: uiLocale }),
  response: z.object({
    locale: localeField,
    categories: z.array(publicCategory).openapi({
      description: "The visible categories",
    }),
  }),
  responseDescription: "Public categories with article counts",
  errors: missing,
  handler: async ({ db, caller, query }) => {
    const viewer = await openHelpCenter(db, caller, "widget", query.locale, {
      fallback: true,
    });
    return {
      locale: viewer.locale,
      categories: await visibleCategories(db, viewer),
    };
  },
});

const articles = defineQuillsRoute({
  audience: "widget",
  signIn: "if-present",
  method: "get",
  path: "/widget/help/articles",
  operationId: "listQuillsWidgetHelpArticles",
  summary: "List help articles for the widget",
  description:
    "Lists all public articles, or the direct articles of one category, in page order; paginate with offset and nextOffset. Items leave out the body. Works without a widget session; send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>` to also see content gated to an identified visitor's segments. Needs the help center module and the widget on, and a private portal must admit the caller.",
  action: "read",
  query: z.object({
    product: productSelector,
    locale: uiLocale,
    categoryId: flexibleToTypeIdSchema("kb_category").optional().openapi({
      description:
        "Lists only the direct articles of this category. Omit for all public articles.",
      example: "kb_category_01m8rxfrbhfzr9r83a29m5ke14",
    }),
    offset: z.coerce.number().int().min(0).max(100000).default(0).openapi({
      description: "Number of articles to skip; pass the previous nextOffset",
      example: 0,
    }),
    limit: z.coerce.number().int().min(1).max(100).default(50).openapi({
      description: "Maximum number of articles to return",
      example: 50,
    }),
  }),
  response: z.object({
    locale: localeField,
    articles: z.array(articleSummary).openapi({
      description: "One page of articles, in page order",
    }),
    nextOffset: z.number().nullable().openapi({
      description: "The offset of the next page. Null on the last page.",
      example: 50,
    }),
  }),
  responseDescription: "A page of articles",
  errors: missing,
  handler: async ({ db, caller, query }) => {
    const viewer = await openHelpCenter(db, caller, "widget", query.locale, {
      fallback: true,
    });
    const product = query.product
      ? await productRoute(db, query.product)
      : null;
    if (query.categoryId) {
      const [found] = await db
        .select({ id: helpCenterCategories.id })
        .from(helpCenterCategories)
        .where(
          and(
            eq(helpCenterCategories.id, query.categoryId),
            visibleCategory(viewer.segmentIds),
          ),
        );
      if (!found) throw notFound("Category");
    }
    const rows = await visibleArticles(db, viewer, {
      where: and(
        product?.helpCategoryId
          ? eq(helpCenterArticles.categoryId, product.helpCategoryId)
          : undefined,
        query.categoryId
          ? eq(helpCenterArticles.categoryId, query.categoryId)
          : undefined,
      ),
      limit: query.limit + 1,
      offset: query.offset,
    });
    return {
      locale: viewer.locale,
      articles: rows.slice(0, query.limit).map(summaryOf),
      nextOffset: rows.length > query.limit ? query.offset + query.limit : null,
    };
  },
});

const article = defineQuillsRoute({
  audience: "widget",
  signIn: "if-present",
  method: "get",
  path: "/widget/help/articles/{ref}",
  operationId: "getQuillsWidgetHelpArticle",
  summary: "Get a help article for the widget by ID or slug",
  description:
    "Returns one public article with its body. `ref` is an article TypeID or slug. Without a published translation in the locale the article comes in the default locale; `locale` names the one used. `helpful` is the visitor's own vote. Works without a widget session; send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>` to also see content gated to an identified visitor's segments. Needs the help center module and the widget on, and a private portal must admit the caller.",
  action: "read",
  params: z.object({
    ref: z
      .string()
      .min(1)
      .max(200)
      .regex(/^[a-z0-9][a-z0-9_-]*$/, "Use an article ID or slug")
      .openapi({
        description: "The article ID or slug",
        example: "article_01m8rxfrbhfzr9r837k90wcggm",
      }),
  }),
  query: z.object({ product: productSelector, locale: uiLocale }),
  response: publicArticle.extend({
    locale: localeField,
    helpful: z.boolean().nullable().openapi({
      description:
        "The visitor's own vote: true for helpful, false for not helpful. Null without a vote or a session.",
      example: null,
    }),
  }),
  responseDescription: "The article",
  errors: missing,
  handler: async ({ db, caller, params, query }) => {
    const viewer = await openHelpCenter(db, caller, "widget", query.locale, {
      fallback: true,
    });
    const product = query.product
      ? await productRoute(db, query.product)
      : null;
    const where = isValidTypeId(params.ref, "article")
      ? eq(helpCenterArticles.id, params.ref as KbArticleId)
      : eq(helpCenterArticles.slug, params.ref);
    const load = (locale: string) =>
      visibleArticles(
        db,
        { ...viewer, locale },
        {
          where: and(
            where,
            product?.helpCategoryId
              ? eq(helpCenterArticles.categoryId, product.helpCategoryId)
              : undefined,
          ),
          limit: 1,
          content: true,
        },
      );
    let locale = viewer.locale;
    let [found] = await load(locale);
    if (!found && locale !== DEFAULT_LOCALE)
      [found] = await load((locale = DEFAULT_LOCALE));
    if (!found) throw notFound("Article");
    const [vote] = caller.principalId
      ? await db
          .select({ helpful: helpCenterArticleFeedback.helpful })
          .from(helpCenterArticleFeedback)
          .where(
            and(
              eq(helpCenterArticleFeedback.articleId, found.id as KbArticleId),
              eq(helpCenterArticleFeedback.principalId, caller.principalId),
            ),
          )
      : [];
    return { ...found, locale, helpful: vote?.helpful ?? null };
  },
});

export default apiRouter()
  .openapi(...categories)
  .openapi(...articles)
  .openapi(...article);
