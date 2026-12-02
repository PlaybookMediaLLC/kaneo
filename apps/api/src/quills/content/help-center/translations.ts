import { and, asc, eq, isNull } from "drizzle-orm";
import type { KbArticleId, KbCategoryId } from "@kaneo/ids";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../../openapi";
import {
  helpCenterArticles,
  helpCenterArticleTranslations,
  helpCenterCategories,
  helpCenterCategoryTranslations,
} from "../../../database/quills/schema/kb";
import { defineQuillsRoute } from "../../framework/define-route";
import { articleParams } from "./articles";
import { categoryParams, requireCategory } from "./categories";
import { locale, notFound, readConfig, type Db } from "./shared";

// Default-locale text stays on the article or category; translations are separate rows, so a
// translation never changes the base row or its public URL ID. As in the source, any supported
// locale is accepted, and the statuses list the enabled additional locales.

const articleTranslation = z
  .object({
    id: z.string().openapi({
      description: "Translation ID",
      example: "kb_article_translation_01jd3a1b3c5d7e9f1g3h5j7k9m",
    }),
    locale: z.string().openapi({
      description: "Locale code of the translation",
      example: "fr",
    }),
    title: z.string().openapi({
      description: "Translated title",
      example: "Réinitialiser votre mot de passe",
    }),
    description: z.string().nullable().openapi({
      description: "Translated summary; null when empty",
      example: "Retrouvez l'accès à votre compte en deux minutes",
    }),
    content: z.string().openapi({
      description: "Translated body in Markdown",
      example: "## Étapes\n\n1. Ouvrez **Connexion**.",
    }),
    status: z.enum(["draft", "published"]).openapi({
      description:
        "`draft`: hidden from visitors. `published`: shown when the article itself is published and the locale is enabled. Independent of the article's own state. Public reads show published translations only.",
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the translation was created",
      example: "2026-11-18T14:32:05.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "When the translation's text or status last changed",
      example: "2026-11-20T09:15:42.000Z",
    }),
  })
  .openapi("QuillsHelpCenterArticleTranslation");
const categoryTranslation = z
  .object({
    id: z.string().openapi({
      description: "Translation ID",
      example: "kb_category_translation_01jd3b2c4d6e8f0g2h4j6k8m0n",
    }),
    locale: z.string().openapi({
      description: "Locale code of the translation",
      example: "fr",
    }),
    name: z.string().openapi({
      description:
        "Translated name; empty means untranslated, and the category is then hidden in that locale",
      example: "Facturation",
    }),
    description: z.string().nullable().openapi({
      description: "Translated description; null when empty",
      example: "Factures, moyens de paiement et changements de forfait",
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the translation was created",
      example: "2026-11-18T14:32:05.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "When the translation last changed",
      example: "2026-11-20T09:15:42.000Z",
    }),
  })
  .openapi("QuillsHelpCenterCategoryTranslation");
const articleColumns = {
  id: helpCenterArticleTranslations.id,
  locale: helpCenterArticleTranslations.locale,
  title: helpCenterArticleTranslations.title,
  description: helpCenterArticleTranslations.description,
  content: helpCenterArticleTranslations.content,
  status: helpCenterArticleTranslations.status,
  createdAt: helpCenterArticleTranslations.createdAt,
  updatedAt: helpCenterArticleTranslations.updatedAt,
};
const categoryColumns = {
  id: helpCenterCategoryTranslations.id,
  locale: helpCenterCategoryTranslations.locale,
  name: helpCenterCategoryTranslations.name,
  description: helpCenterCategoryTranslations.description,
  createdAt: helpCenterCategoryTranslations.createdAt,
  updatedAt: helpCenterCategoryTranslations.updatedAt,
};
const byLocale = z.object({
  locale: locale.openapi({
    description: "Locale code of the translation to delete",
    example: "fr",
  }),
});
const statusEntry = <S extends z.ZodType>(status: S) =>
  z.object({
    locale: z.string().openapi({
      description: "An enabled additional locale",
      example: "fr",
    }),
    status,
    updatedAt: nullableResponseTimestamp.openapi({
      description:
        "When the locale's translation last changed; null when there is none",
      example: "2026-11-20T09:15:42.000Z",
    }),
  });

/** A live article, locked against a concurrent delete. */
async function requireArticle(db: Db, id: KbArticleId) {
  const [row] = await db
    .select({ id: helpCenterArticles.id })
    .from(helpCenterArticles)
    .where(
      and(eq(helpCenterArticles.id, id), isNull(helpCenterArticles.deletedAt)),
    )
    .for("no key update");
  if (!row) throw notFound("Article");
}

const articleTranslationOf = (id: KbArticleId, value: string) =>
  and(
    eq(helpCenterArticleTranslations.articleId, id),
    eq(helpCenterArticleTranslations.locale, value),
  );
const categoryTranslationOf = (id: KbCategoryId, value: string) =>
  and(
    eq(helpCenterCategoryTranslations.categoryId, id),
    eq(helpCenterCategoryTranslations.locale, value),
  );

const listArticleTranslations = defineQuillsRoute({
  method: "get",
  path: "/help-center/articles/{articleId}/translations",
  operationId: "listQuillsHelpCenterArticleTranslations",
  summary: "List an article's translations and a status per enabled locale",
  description:
    "Lists every stored translation of a live article, sorted by locale, including translations for locales that are no longer enabled. `statuses` has one entry per enabled additional locale. Requires the `quills:read` permission.",
  action: "read",
  params: articleParams,
  response: z.object({
    translations: z.array(articleTranslation).openapi({
      description: "Stored translations, sorted by locale code",
    }),
    statuses: z
      .array(
        statusEntry(
          z.enum(["draft", "published", "untranslated"]).openapi({
            description:
              "`draft`: a translation exists but is hidden. `published`: a translation is shown to visitors. `untranslated`: no translation exists.",
          }),
        ),
      )
      .openapi({
        description:
          "Translation state for each enabled additional locale, in the order the locales were enabled",
      }),
  }),
  responseDescription: "Translations and locale statuses",
  errors: { 404: "Article not found or deleted" },
  handler: async ({ db, params: { articleId } }) => {
    const [found] = await db
      .select({ id: helpCenterArticles.id })
      .from(helpCenterArticles)
      .where(
        and(
          eq(helpCenterArticles.id, articleId),
          isNull(helpCenterArticles.deletedAt),
        ),
      );
    if (!found) throw notFound("Article");
    const translations = await db
      .select(articleColumns)
      .from(helpCenterArticleTranslations)
      .where(eq(helpCenterArticleTranslations.articleId, articleId))
      .orderBy(asc(helpCenterArticleTranslations.locale));
    const { locales } = await readConfig(db);
    return {
      translations,
      statuses: locales.additional.map((code) => {
        const row = translations.find((t) => t.locale === code);
        return {
          locale: code,
          status: row?.status ?? ("untranslated" as const),
          updatedAt: row?.updatedAt ?? null,
        };
      }),
    };
  },
});

const saveArticleTranslation = defineQuillsRoute({
  method: "put",
  path: "/help-center/articles/{articleId}/translations",
  operationId: "saveQuillsHelpCenterArticleTranslation",
  summary: "Create or replace an article translation",
  description:
    "Creates or replaces the translation of a live article in one locale. Any supported locale is accepted, enabled or not. A new translation starts as a draft; replacing one keeps its status. The article and its URL ID do not change. Records a `help_center.article_translation_saved` event. Requires the `quills:update` permission.",
  action: "update",
  params: articleParams,
  body: z.object({
    locale,
    title: z.string().trim().max(200).openapi({
      description: "Translated title, trimmed, up to 200 characters",
      example: "Réinitialiser votre mot de passe",
    }),
    description: z.string().trim().max(300).nullable().optional().openapi({
      description:
        "Translated summary, up to 300 characters. Left out, null or empty: no summary.",
      example: "Retrouvez l'accès à votre compte en deux minutes",
    }),
    content: z.string().max(100000).openapi({
      description:
        "Translated body in Markdown, up to 100,000 characters. A stored rich-text body is cleared.",
      example: "## Étapes\n\n1. Ouvrez **Connexion**.",
    }),
  }),
  response: articleTranslation,
  responseDescription: "The saved translation",
  errors: { 404: "Article not found or deleted" },
  event: ({ params }, result) => ({
    type: "help_center.article_translation_saved",
    entityType: "article",
    entityId: params.articleId,
    payload: { locale: result.locale },
  }),
  handler: async ({ db, params: { articleId }, body }) => {
    await requireArticle(db, articleId);
    const text = {
      title: body.title,
      description: body.description || null,
      content: body.content,
      // An imported rich body would otherwise outlive the new text.
      contentJson: null,
    };
    const [row] = await db
      .insert(helpCenterArticleTranslations)
      .values({ articleId, locale: body.locale, ...text })
      .onConflictDoUpdate({
        target: [
          helpCenterArticleTranslations.workspaceId,
          helpCenterArticleTranslations.articleId,
          helpCenterArticleTranslations.locale,
        ],
        set: { ...text, updatedAt: new Date() },
      })
      .returning(articleColumns);
    return row!;
  },
});

const setArticleTranslationStatus = defineQuillsRoute({
  method: "put",
  path: "/help-center/articles/{articleId}/translations/status",
  operationId: "setQuillsHelpCenterArticleTranslationStatus",
  summary: "Publish or unpublish an article translation",
  description:
    "Sets the status of an existing translation of a live article. Visitors see a published translation only while the article is published and the locale is enabled. Records a `help_center.article_translation_status_changed` event. Requires the `quills:update` permission.",
  action: "update",
  params: articleParams,
  body: z.object({
    locale,
    status: z.enum(["draft", "published"]).openapi({
      description:
        "`draft`: hide the translation from visitors. `published`: show it to visitors.",
    }),
  }),
  response: articleTranslation,
  responseDescription: "The translation",
  errors: {
    404: "Article not found or deleted, or it has no translation in the locale",
  },
  event: ({ params }, result) => ({
    type: "help_center.article_translation_status_changed",
    entityType: "article",
    entityId: params.articleId,
    payload: { locale: result.locale, status: result.status },
  }),
  handler: async ({ db, params: { articleId }, body }) => {
    await requireArticle(db, articleId);
    const [row] = await db
      .update(helpCenterArticleTranslations)
      .set({ status: body.status, updatedAt: new Date() })
      .where(articleTranslationOf(articleId, body.locale))
      .returning(articleColumns);
    if (!row) throw notFound("Translation");
    return row;
  },
});

const deleteArticleTranslation = defineQuillsRoute({
  method: "delete",
  path: "/help-center/articles/{articleId}/translations",
  operationId: "deleteQuillsHelpCenterArticleTranslation",
  summary: "Delete an article translation",
  description:
    "Deletes a live article's translation in one locale for good; visitors in that locale no longer see the article. Records a `help_center.article_translation_deleted` event. Requires the `quills:delete` permission.",
  action: "delete",
  params: articleParams,
  query: byLocale,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted translation",
      example: "kb_article_translation_01jd3a1b3c5d7e9f1g3h5j7k9m",
    }),
    locale: z.string().openapi({
      description: "Locale code of the deleted translation",
      example: "fr",
    }),
  }),
  responseDescription: "The deleted translation",
  errors: {
    404: "Article not found or deleted, or it has no translation in the locale",
  },
  event: ({ params, query }) => ({
    type: "help_center.article_translation_deleted",
    entityType: "article",
    entityId: params.articleId,
    payload: { locale: query.locale },
  }),
  handler: async ({ db, params: { articleId }, query }) => {
    await requireArticle(db, articleId);
    const [row] = await db
      .delete(helpCenterArticleTranslations)
      .where(articleTranslationOf(articleId, query.locale))
      .returning({
        id: helpCenterArticleTranslations.id,
        locale: helpCenterArticleTranslations.locale,
      });
    if (!row) throw notFound("Translation");
    return row;
  },
});

const listCategoryTranslations = defineQuillsRoute({
  method: "get",
  path: "/help-center/categories/{categoryId}/translations",
  operationId: "listQuillsHelpCenterCategoryTranslations",
  summary: "List a category's translations and a status per enabled locale",
  description:
    "Lists every stored translation of a live category, sorted by locale, including translations for locales that are no longer enabled. `statuses` has one entry per enabled additional locale; a category counts as translated when its translated name is not empty. Requires the `quills:read` permission.",
  action: "read",
  params: categoryParams,
  response: z.object({
    translations: z.array(categoryTranslation).openapi({
      description: "Stored translations, sorted by locale code",
    }),
    statuses: z
      .array(
        statusEntry(
          z.enum(["translated", "untranslated"]).openapi({
            description:
              "`translated`: the translated name is not empty. `untranslated`: no translation, or an empty name.",
          }),
        ),
      )
      .openapi({
        description:
          "Translation state for each enabled additional locale, in the order the locales were enabled",
      }),
  }),
  responseDescription: "Translations and locale statuses",
  errors: { 404: "Category not found or deleted" },
  handler: async ({ db, params: { categoryId } }) => {
    const [found] = await db
      .select({ id: helpCenterCategories.id })
      .from(helpCenterCategories)
      .where(
        and(
          eq(helpCenterCategories.id, categoryId),
          isNull(helpCenterCategories.deletedAt),
        ),
      );
    if (!found) throw notFound("Category");
    const translations = await db
      .select(categoryColumns)
      .from(helpCenterCategoryTranslations)
      .where(eq(helpCenterCategoryTranslations.categoryId, categoryId))
      .orderBy(asc(helpCenterCategoryTranslations.locale));
    const { locales } = await readConfig(db);
    return {
      translations,
      statuses: locales.additional.map((code) => {
        const row = translations.find((t) => t.locale === code);
        return {
          locale: code,
          status: row?.name.trim()
            ? ("translated" as const)
            : ("untranslated" as const),
          updatedAt: row?.updatedAt ?? null,
        };
      }),
    };
  },
});

const saveCategoryTranslation = defineQuillsRoute({
  method: "put",
  path: "/help-center/categories/{categoryId}/translations",
  operationId: "saveQuillsHelpCenterCategoryTranslation",
  summary: "Create or replace a category translation",
  description:
    "Creates or replaces the translation of a live category in one locale. Any supported locale is accepted, enabled or not. Category translations have no status: a category shows in a locale once its translated name is not empty. Records a `help_center.category_translation_saved` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params: categoryParams,
  body: z.object({
    locale,
    name: z.string().trim().max(200).openapi({
      description:
        "Translated name, trimmed, up to 200 characters. Empty leaves the category hidden in that locale.",
      example: "Facturation",
    }),
    description: z.string().trim().max(2000).nullable().optional().openapi({
      description:
        "Translated description, up to 2,000 characters. Left out, null or empty: no description.",
      example: "Factures, moyens de paiement et changements de forfait",
    }),
  }),
  response: categoryTranslation,
  responseDescription: "The saved translation",
  errors: { 404: "Category not found or deleted" },
  event: ({ params }, result) => ({
    type: "help_center.category_translation_saved",
    entityType: "help_center_category",
    entityId: params.categoryId,
    payload: { locale: result.locale },
  }),
  handler: async ({ db, params: { categoryId }, body }) => {
    await requireCategory(db, categoryId);
    const text = { name: body.name, description: body.description || null };
    const [row] = await db
      .insert(helpCenterCategoryTranslations)
      .values({ categoryId, locale: body.locale, ...text })
      .onConflictDoUpdate({
        target: [
          helpCenterCategoryTranslations.workspaceId,
          helpCenterCategoryTranslations.categoryId,
          helpCenterCategoryTranslations.locale,
        ],
        set: { ...text, updatedAt: new Date() },
      })
      .returning(categoryColumns);
    return row!;
  },
});

const deleteCategoryTranslation = defineQuillsRoute({
  method: "delete",
  path: "/help-center/categories/{categoryId}/translations",
  operationId: "deleteQuillsHelpCenterCategoryTranslation",
  summary: "Delete a category translation",
  description:
    "Deletes a live category's translation in one locale for good; the category is then hidden in that locale. Records a `help_center.category_translation_deleted` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params: categoryParams,
  query: byLocale,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted translation",
      example: "kb_category_translation_01jd3b2c4d6e8f0g2h4j6k8m0n",
    }),
    locale: z.string().openapi({
      description: "Locale code of the deleted translation",
      example: "fr",
    }),
  }),
  responseDescription: "The deleted translation",
  errors: {
    404: "Category not found or deleted, or it has no translation in the locale",
  },
  event: ({ params, query }) => ({
    type: "help_center.category_translation_deleted",
    entityType: "help_center_category",
    entityId: params.categoryId,
    payload: { locale: query.locale },
  }),
  handler: async ({ db, params: { categoryId }, query }) => {
    await requireCategory(db, categoryId);
    const [row] = await db
      .delete(helpCenterCategoryTranslations)
      .where(categoryTranslationOf(categoryId, query.locale))
      .returning({
        id: helpCenterCategoryTranslations.id,
        locale: helpCenterCategoryTranslations.locale,
      });
    if (!row) throw notFound("Translation");
    return row;
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listArticleTranslations)
  .openapi(...saveArticleTranslation)
  .openapi(...setArticleTranslationStatus)
  .openapi(...deleteArticleTranslation)
  .openapi(...listCategoryTranslations)
  .openapi(...saveCategoryTranslation)
  .openapi(...deleteCategoryTranslation);
