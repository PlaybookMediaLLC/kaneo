import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { helpCenterArticles } from "../../database/quills/schema/kb";
import { defineQuillsRoute } from "../framework/define-route";
import {
  DEFAULT_LOCALE,
  locale,
  readConfig,
} from "../content/help-center/shared";
import { exactDistance } from "./engine/distance";
import { embed, requireAi, requireEmbeddings, toHttp } from "./provider";
import { logUsage } from "./runs";

// AI features of the help center. Auto-translation is a request that a worker runs after commit;
// it also runs for help_center.article_published when the publish recorded autoTranslate.
// Semantic search embeds the query in `load`, before the transaction, and logs the usage.

const translate = defineQuillsRoute({
  method: "post",
  path: "/help-center/articles/{articleId}/auto-translate",
  operationId: "requestQuillsArticleTranslation",
  summary: "Translate a help-center article with AI",
  description:
    "Requests an AI translation of a help-center article into one locale. After commit, a worker translates the title, description and content (Markdown, links and code kept; the content is cut at 30,000 characters) and saves the result as a draft translation. It replaces an existing draft translation in that locale but never a published one. The locale must be one of the help center's additional locales, not its default. Records a `help_center.article_translation_requested` event; the AI usage is logged by the worker. Requires the `update` permission.",
  action: "update",
  params: z.object({
    articleId: flexibleToTypeIdSchema("article").openapi({
      description: "ID of the help-center article, as a TypeID or UUID",
      example: "article_01m8rxzh33enbtnx9j9vmdpc39",
    }),
  }),
  body: z.object({
    locale: locale.openapi({
      description:
        "Target locale code. Must be one of the help center's additional locales.",
      example: "fr",
    }),
  }),
  load: async () => {
    requireAi();
  },
  response: z.object({
    requested: z.literal(true).openapi({
      description: "Always true: the translation request was recorded",
      example: true,
    }),
  }),
  responseDescription: "The request was recorded",
  errors: {
    404: "No article with this ID exists in the workspace, or it is deleted",
    409: "No AI provider is configured, or the locale is the help center's default or not one of its additional locales",
  },
  event: ({ params, body }) => ({
    type: "help_center.article_translation_requested",
    entityType: "article",
    entityId: params.articleId,
    payload: { locale: body.locale },
  }),
  handler: async ({ db, params, body }) => {
    const [article] = await db
      .select({ id: helpCenterArticles.id })
      .from(helpCenterArticles)
      .where(
        and(
          eq(helpCenterArticles.id, params.articleId),
          isNull(helpCenterArticles.deletedAt),
        ),
      );
    if (!article)
      throw new HTTPException(404, { message: "Article not found" });
    const config = await readConfig(db);
    if (
      body.locale === (config.locales.default || DEFAULT_LOCALE) ||
      !config.locales.additional.includes(body.locale)
    )
      throw new HTTPException(409, {
        message: "Enable this locale in the help-center settings first",
      });
    return { requested: true as const };
  },
});

const search = defineQuillsRoute({
  method: "post",
  path: "/help-center/semantic-search",
  operationId: "searchQuillsHelpCenterSemantic",
  summary: "Search help-center articles by meaning",
  description:
    "Embeds the query and ranks the workspace's help-center articles that have an embedding by cosine similarity, most similar first. Drafts are included and marked with `published: false`; deleted articles are left out. Logs the embedding's AI usage for the `help_center_search` step and changes nothing else. Requires the `read` permission. Answers 409 when no embedding model is configured and 502 when the provider call fails.",
  action: "read",
  body: z.object({
    query: z.string().trim().min(1).max(200).openapi({
      description: "What to search for, in natural language",
      example: "How do I reset my password?",
    }),
    limit: z.number().int().min(1).max(20).default(10).openapi({
      description: "Maximum number of articles to return. Defaults to 10.",
      example: 5,
    }),
  }),
  load: async ({ body }) => {
    requireEmbeddings();
    return embed([body.query]).catch((error) => {
      throw toHttp(error);
    });
  },
  response: z.object({
    items: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "ID of the article",
            example: "article_01m8rxzh33enbtnx9j9vmdpc39",
          }),
          title: z.string().openapi({
            description: "Title of the article",
            example: "Reset your password",
          }),
          published: z.boolean().openapi({
            description: "Whether the article is published; false for a draft",
            example: true,
          }),
          score: z.number().openapi({
            description:
              "Cosine similarity to the query, up to 1 (identical meaning)",
            example: 0.83,
          }),
        }),
      )
      .openapi({ description: "Matching articles, most similar first" }),
  }),
  responseDescription: "Articles, most similar first",
  errors: { 409: "No AI provider or no embedding model is configured" },
  event: {
    none: "A search changes no domain data; the usage log row is its record",
  },
  handler: async ({ db, body, loaded }) => {
    await logUsage(db, [
      {
        step: "help_center_search",
        callType: "embedding",
        usage: loaded.usage,
      },
    ]);
    const vector = sql`${JSON.stringify(loaded.vectors[0])}::vector`;
    const distance = exactDistance(helpCenterArticles.embedding, vector);
    return {
      items: await db
        .select({
          id: helpCenterArticles.id,
          title: helpCenterArticles.title,
          published: sql<boolean>`${helpCenterArticles.publishedAt} IS NOT NULL`,
          score: sql<number>`(1 - ${distance})::float8`,
        })
        .from(helpCenterArticles)
        .where(
          and(
            isNull(helpCenterArticles.deletedAt),
            isNotNull(helpCenterArticles.embedding),
          ),
        )
        .orderBy(distance)
        .limit(body.limit),
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...translate)
  .openapi(...search);
