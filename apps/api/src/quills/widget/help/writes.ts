import { productRoute, productSelector } from "../../products/model";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z } from "../../../openapi";
import { defineQuillsRoute } from "../../framework/define-route";
import {
  recordSearchClick,
  searchArticlesWithMeta,
  searchBody,
  searchEvent,
  searchHit,
  searchRateLimit,
} from "../../content/public/help-center/search";
import { openHelpCenter } from "../../content/public/help-center/visibility";
import {
  recordVote,
  voteEvent,
  voteResult,
} from "../../content/public/help-center/votes";

// Widget help writes: the visitor's article vote, hybrid knowledge-base search and click tracking.

const localeField = z.string().openapi({
  description:
    "The help center locale the content is in: the requested locale when enabled, else the default locale",
  example: "en",
});

const feedback = defineQuillsRoute({
  audience: "widget",
  rateLimit: { limit: 30, windowSeconds: 600 },
  method: "put",
  path: "/widget/help/articles/{articleId}/feedback",
  operationId: "setQuillsWidgetHelpArticleFeedback",
  summary: "Set the widget visitor's helpful or not-helpful vote on an article",
  description:
    "Sets the visitor's helpful or not-helpful vote on a public article: one vote per visitor, and a repeated vote changes nothing. Send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>`. Needs the help center module and the widget on, and a private portal must admit the caller. Records a `help_center.article_feedback_recorded` event when the vote changed. Limited to 30 attempts per client IP and workspace per 10 minutes.",
  action: "update",
  params: z.object({
    articleId: flexibleToTypeIdSchema("article").openapi({
      description: "The article ID",
      example: "article_01m8rxfrbhfzr9r837k90wcggm",
    }),
  }),
  body: z.object({
    helpful: z.boolean().openapi({
      description: "true: helpful. false: not helpful.",
      example: true,
    }),
  }),
  response: voteResult,
  responseDescription: "The visitor's vote",
  errors: {
    404: "The help center or widget is off, or the article is not visible to the caller",
    409: "Another vote by the same visitor was recorded at the same time; retry",
  },
  event: voteEvent,
  handler: async ({ db, caller, params, body }) =>
    recordVote(
      db,
      await openHelpCenter(db, caller, "widget", undefined),
      params.articleId,
      caller.principalId,
      body.helpful,
    ),
});

const search = defineQuillsRoute({
  audience: "widget",
  signIn: "if-present",
  rateLimit: searchRateLimit,
  method: "post",
  path: "/widget/kb-search",
  operationId: "searchQuillsWidgetHelp",
  summary: "Search help articles from the widget",
  description:
    "Searches the public articles the caller may see with hybrid search (full-text, prefix, typo tolerance and synonyms), best match first. Returns queryId for click-through tracking when the search was recorded. Works without a widget session; send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>` to also see content gated to an identified visitor's segments. Needs the help center module and the widget on, and a private portal must admit the caller. Limited to 60 requests per client IP and workspace per minute.",
  action: "read",
  body: searchBody.extend({ product: productSelector }),
  response: z.object({
    locale: localeField,
    queryId: z.string().nullable().openapi({
      description:
        "The recorded search, for recordQuillsWidgetHelpSearchClick. Null when the search was not recorded.",
      example: "3f2b8c1e-9a4d-4e7b-8c2f-1a6d5e9b0c3a",
    }),
    articles: z.array(searchHit).openapi({
      description: "Matching articles, best match first",
    }),
  }),
  responseDescription: "Matching articles, best first",
  errors: {
    404: "The help center or widget is off, or the caller may not open a private portal",
  },
  event: searchEvent,
  handler: async ({ db, caller, body }) => {
    const viewer = await openHelpCenter(db, caller, "widget", body.locale, {
      fallback: true,
    });
    const result = await searchArticlesWithMeta(
      db,
      viewer,
      body.query,
      body.limit,
      {
        record: body.record,
        categoryId: body.product
          ? (await productRoute(db, body.product)).helpCategoryId
          : null,
      },
    );
    return {
      locale: viewer.locale,
      queryId: result.queryId,
      articles: result.articles,
    };
  },
});

const searchClick = defineQuillsRoute({
  audience: "widget",
  signIn: "if-present",
  rateLimit: searchRateLimit,
  method: "post",
  path: "/widget/kb-search/{queryId}/click",
  operationId: "recordQuillsWidgetHelpSearchClick",
  summary: "Record which article a widget visitor clicked from search results",
  description:
    "Records the article that the visitor opened from a recorded search, for search analytics. Only the first click of a search is kept; later clicks answer recorded without a change. Works without a widget session; send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>` to also see content gated to an identified visitor's segments. Needs the help center module and the widget on, and a private portal must admit the caller. Records no event. Limited to 60 requests per client IP and workspace per minute.",
  action: "update",
  params: z.object({
    queryId: z.uuid().openapi({
      description: "The queryId from searchQuillsWidgetHelp",
      example: "3f2b8c1e-9a4d-4e7b-8c2f-1a6d5e9b0c3a",
    }),
  }),
  body: z.object({
    articleId: flexibleToTypeIdSchema("article").openapi({
      description: "The article the visitor opened",
      example: "article_01m8rxfrbhfzr9r837k90wcggm",
    }),
  }),
  response: z.object({
    recorded: z.literal(true).openapi({
      description: "Always true on success",
      example: true,
    }),
  }),
  responseDescription: "Click recorded",
  errors: {
    404: "The help center or widget is off, the search query is unknown, or the article is not visible to the caller",
  },
  event: { none: "Click-through analytics update on kb_search_queries" },
  handler: async ({ db, caller, params, body }) => {
    const viewer = await openHelpCenter(db, caller, "widget", undefined, {
      fallback: true,
    });
    return recordSearchClick(db, viewer, params.queryId, body.articleId);
  },
});

export default apiRouter()
  .openapi(...feedback)
  .openapi(...search)
  .openapi(...searchClick);
