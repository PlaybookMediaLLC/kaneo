import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { KbArticleId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../../openapi";
import { principal } from "../../../database/quills/schema/auth";
import {
  helpCenterArticles,
  helpCenterCategories,
} from "../../../database/quills/schema/kb";
import { defineQuillsRoute } from "../../framework/define-route";
import { statusOf } from "../../feedback/changelog";
import { checkOrder, positionCase } from "../../feedback/id-sets";
import { idList, someField } from "../../feedback/schemas";
import { categoryParams, requireCategory } from "./categories";
import {
  conflict,
  defaultCategoryId,
  deleteRedirectRules,
  freeSlug,
  inTrash,
  notFound,
  orderList,
  readConfig,
  requireSegments,
  restoreCutoff,
  rethrowUnique,
  slug,
  slugify,
  type Db,
} from "./shared";

export const article = z
  .object({
    id: z.string().openapi({
      description: "Article ID",
      example: "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
    }),
    urlId: z.number().openapi({
      description:
        "Public numeric ID in help-center URLs. Updates and translations never change it.",
      example: 42,
    }),
    slug: z.string().openapi({
      description:
        "URL slug, unique among the workspace's articles, deleted ones included",
      example: "reset-your-password",
    }),
    title: z.string().openapi({
      description: "Title in the default locale",
      example: "Reset your password",
    }),
    description: z.string().nullable().openapi({
      description: "Short summary in the default locale; null when empty",
      example: "Get back into your account in two minutes",
    }),
    content: z.string().openapi({
      description: "Body in Markdown, in the default locale",
      example:
        "## Steps\n\n1. Open **Sign in**.\n2. Choose **Forgot password**.",
    }),
    status: z.enum(["draft", "scheduled", "published"]).openapi({
      description:
        "Publish state, derived from `publishedAt`. `draft`: not published. `scheduled`: publishes at a future `publishedAt`. `published`: live now. Public help-center reads show published articles only. Drafts are teammate data.",
    }),
    publishedAt: nullableResponseTimestamp.openapi({
      description:
        "When the article was or will be published; null for a draft",
      example: "2026-11-19T10:00:00.000Z",
    }),
    position: z.number().nullable().openapi({
      description:
        "Sort position in its category, lowest first; null sorts after positioned articles",
      example: 1,
    }),
    segmentIds: z.array(z.string()).openapi({
      description:
        "Customer segments that can see the article publicly. Empty: no segment restriction beyond the category's.",
      example: [],
    }),
    viewCount: z.number().openapi({
      description: "Stored view count of the article",
      example: 318,
    }),
    helpfulCount: z.number().openapi({
      description: 'Number of current "helpful" votes',
      example: 27,
    }),
    notHelpfulCount: z.number().openapi({
      description: 'Number of current "not helpful" votes',
      example: 3,
    }),
    category: z
      .object({
        id: z.string().openapi({
          description: "Category ID",
          example: "kb_category_01jd3k8m2q5r7t9v1w3x5y7z9a",
        }),
        urlId: z.number().openapi({
          description: "Public numeric ID of the category in help-center URLs",
          example: 12,
        }),
        slug: z.string().openapi({
          description: "URL slug of the category",
          example: "account",
        }),
        name: z.string().openapi({
          description: "Category name in the default locale",
          example: "Account",
        }),
      })
      .openapi({ description: "The category the article is filed in" }),
    author: z
      .object({
        id: z.string().openapi({
          description: "Principal ID of the author",
          example: "principal_01jd3v5w7x9y1z3a5b7c9d1e3f",
        }),
        name: z.string().openapi({
          description: "Display name of the author",
          example: "Ada Park",
        }),
        avatarUrl: z.string().nullable().openapi({
          description: "Avatar image URL; null when the author has none",
          example: "https://example.com/avatars/ada.png",
        }),
      })
      .nullable()
      .openapi({
        description:
          "The teammate who created the article; null when unknown or without a display name",
      }),
    createdAt: responseTimestamp.openapi({
      description: "When the article was created",
      example: "2026-11-18T14:32:05.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "When the article was last changed",
      example: "2026-11-20T09:15:42.000Z",
    }),
    deletedAt: nullableResponseTimestamp.openapi({
      description:
        "When the article was deleted; null for a live article. A deleted article can be restored for 30 days.",
      example: null,
    }),
  })
  .openapi("QuillsHelpCenterArticle");
const listed = article.omit({ content: true });
const changed = article.extend({
  transition: z.enum(["published", "unpublished"]).nullable().openapi({
    description: "The publish state change this request made, if any",
  }),
  autoTranslateRequested: z.boolean().openapi({
    description:
      "True when the publish asked the auto-translate worker for draft translations",
  }),
});
const columns = {
  id: helpCenterArticles.id,
  urlId: helpCenterArticles.urlId,
  slug: helpCenterArticles.slug,
  title: helpCenterArticles.title,
  description: helpCenterArticles.description,
  content: helpCenterArticles.content,
  publishedAt: helpCenterArticles.publishedAt,
  position: helpCenterArticles.position,
  segmentIds: helpCenterArticles.segmentIds,
  viewCount: helpCenterArticles.viewCount,
  helpfulCount: helpCenterArticles.helpfulCount,
  notHelpfulCount: helpCenterArticles.notHelpfulCount,
  createdAt: helpCenterArticles.createdAt,
  updatedAt: helpCenterArticles.updatedAt,
  deletedAt: helpCenterArticles.deletedAt,
  categoryId: helpCenterCategories.id,
  categoryUrlId: helpCenterCategories.urlId,
  categorySlug: helpCenterCategories.slug,
  categoryName: helpCenterCategories.name,
  authorId: principal.id,
  authorName: principal.displayName,
  authorAvatarUrl: principal.avatarUrl,
};
export const articleParams = z.object({
  articleId: flexibleToTypeIdSchema("article").openapi({
    description: "Article ID: an `article_` TypeID or its UUID",
    example: "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
  }),
});
const live = (id: KbArticleId) =>
  and(eq(helpCenterArticles.id, id), isNull(helpCenterArticles.deletedAt));
const fields = {
  categoryId: flexibleToTypeIdSchema("kb_category").optional().openapi({
    description:
      "ID of the live category to file the article in. On create, left out: the General category, created on first use.",
    example: "kb_category_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  title: z.string().trim().min(1).max(200).openapi({
    description: "Title in the default locale, trimmed",
    example: "Reset your password",
  }),
  content: z.string().trim().min(1).max(100000).openapi({
    description:
      "Markdown, up to 100,000 characters. A stored rich-text body is cleared when this changes.",
    example: "## Steps\n\n1. Open **Sign in**.\n2. Choose **Forgot password**.",
  }),
  slug: slug.optional().openapi({
    description:
      "URL slug. On create, left out: made from the title. A taken slug gets the first free numeric suffix, such as `reset-your-password-2`.",
    example: "reset-your-password",
  }),
  description: z.string().trim().max(300).nullable().optional().openapi({
    description:
      "Short summary in the default locale, up to 300 characters. Null or an empty string clears it.",
    example: "Get back into your account in two minutes",
  }),
  position: z.number().int().min(0).max(1000000).nullable().optional().openapi({
    description:
      "Sort position in the category, lowest first. Null: after positioned articles. On create, defaults to null.",
    example: 1,
  }),
  segmentIds: idList("segment")
    .optional()
    .openapi({
      description:
        "Customer segments that can see the article publicly, up to 50 distinct live segment IDs. Empty: no segment restriction beyond the category's. On create, defaults to empty.",
      example: ["segment_01jd3p8q2r5s7t9v1w3x5y7z9b"],
    }),
};

// The list reads no body: it can be 100,000 characters per row.
const { content: _content, ...listColumns } = columns;
const onCategory = eq(helpCenterCategories.id, helpCenterArticles.categoryId);
const onAuthor = eq(principal.id, helpCenterArticles.principalId);
const selectListed = (db: Db) =>
  db
    .select(listColumns)
    .from(helpCenterArticles)
    .innerJoin(helpCenterCategories, onCategory)
    .leftJoin(principal, onAuthor);

type ListRow = Awaited<ReturnType<typeof selectListed>>[number];
const view = ({
  categoryId,
  categoryUrlId,
  categorySlug,
  categoryName,
  authorId,
  authorName,
  authorAvatarUrl,
  ...row
}: ListRow) => ({
  ...row,
  status: statusOf(row.publishedAt),
  category: {
    id: categoryId,
    urlId: categoryUrlId,
    slug: categorySlug,
    name: categoryName,
  },
  author:
    authorId && authorName
      ? { id: authorId, name: authorName, avatarUrl: authorAvatarUrl }
      : null,
});

/** One live article with its body. */
export async function articleById(db: Db, id: KbArticleId) {
  const [row] = await db
    .select(columns)
    .from(helpCenterArticles)
    .innerJoin(helpCenterCategories, onCategory)
    .leftJoin(principal, onAuthor)
    .where(live(id));
  if (!row) throw notFound("Article");
  const { content, ...listed } = row;
  return { ...view(listed), content };
}

const slugTaken = (db: Db, except?: KbArticleId) => async (value: string) =>
  (
    await db
      .select({ id: helpCenterArticles.id })
      .from(helpCenterArticles)
      .where(
        and(
          eq(helpCenterArticles.slug, value),
          except ? ne(helpCenterArticles.id, except) : undefined,
        ),
      )
      .limit(1)
  ).length > 0;

const listArticles = defineQuillsRoute({
  method: "get",
  path: "/help-center/articles",
  operationId: "listQuillsHelpCenterArticles",
  summary: "List help-center articles, drafts included",
  description:
    "Lists articles in every publish state, sorted by creation time (newest first by default) with cursor paging. Items leave out the body. `search` is an English keyword search over the article text; there is no semantic ranking. `deleted=true` lists articles deleted in the last 30 days instead of live ones. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    categoryId: flexibleToTypeIdSchema("kb_category").optional().openapi({
      description:
        "Only articles filed directly in this category; subcategories are not included",
      example: "kb_category_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
    status: z.enum(["draft", "published", "all"]).default("all").openapi({
      description:
        "`draft`: unpublished articles only. `published`: articles published now (scheduled ones excluded). `all` (default): every state. Ignored with `deleted=true`.",
    }),
    search: z.string().trim().min(1).max(200).optional().openapi({
      description:
        "Keywords to match, in web-search syntax (quoted phrases, `or`, `-word`), with English stemming",
      example: "reset password",
    }),
    deleted: z.enum(["true", "false"]).default("false").openapi({
      description:
        "`true`: list articles deleted in the last 30 days instead of live ones. `false` (default): live articles.",
    }),
    sort: z.enum(["newest", "oldest"]).default("newest").openapi({
      description:
        "`newest` (default): most recently created first. `oldest`: earliest created first.",
    }),
    cursor: flexibleToTypeIdSchema("article").optional().openapi({
      description:
        "The previous page's `nextCursor`; the page starts after this article. Keep the other filters and `sort` the same.",
      example: "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
    }),
    limit: z.coerce.number().int().min(1).max(100).default(20).openapi({
      description: "Maximum number of articles to return",
      example: 20,
    }),
  }),
  response: z.object({
    articles: z.array(listed).openapi({
      description: "Articles on this page, without their body",
    }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Cursor for the next page (the last article's ID); null when there is no next page",
      example: "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
    }),
    hasMore: z.boolean().openapi({
      description: "Whether more articles follow this page",
    }),
  }),
  responseDescription: "One page of articles",
  errors: { 404: "The `categoryId` category does not exist" },
  handler: async ({ db, query }) => {
    if (query.categoryId) {
      const [found] = await db
        .select({ id: helpCenterCategories.id })
        .from(helpCenterCategories)
        .where(eq(helpCenterCategories.id, query.categoryId));
      if (!found) throw notFound("Category");
    }
    const trash = query.deleted === "true";
    const conditions: (SQL | undefined)[] = [
      inTrash(helpCenterArticles.deletedAt, trash),
      query.categoryId
        ? eq(helpCenterArticles.categoryId, query.categoryId)
        : undefined,
    ];
    if (!trash && query.status === "draft")
      conditions.push(isNull(helpCenterArticles.publishedAt));
    if (!trash && query.status === "published")
      conditions.push(lte(helpCenterArticles.publishedAt, sql`now()`));
    if (query.search)
      conditions.push(
        sql`${helpCenterArticles.searchVector} @@ websearch_to_tsquery('english', ${query.search})`,
      );
    const oldest = query.sort === "oldest";
    if (query.cursor) {
      const after = oldest ? gt : lt;
      // Compared in SQL: a JS Date drops the stored microseconds and would repeat or skip rows.
      const anchor = db
        .select({ createdAt: helpCenterArticles.createdAt })
        .from(helpCenterArticles)
        .where(eq(helpCenterArticles.id, query.cursor));
      conditions.push(
        or(
          after(helpCenterArticles.createdAt, anchor),
          and(
            eq(helpCenterArticles.createdAt, anchor),
            after(helpCenterArticles.id, query.cursor),
          ),
        ),
      );
    }
    const direction = oldest ? asc : desc;
    const rows = await selectListed(db)
      .where(and(...conditions))
      .orderBy(
        direction(helpCenterArticles.createdAt),
        direction(helpCenterArticles.id),
      )
      .limit(query.limit + 1);
    const items = rows.slice(0, query.limit).map(view);
    const hasMore = rows.length > query.limit;
    return {
      articles: items,
      nextCursor: hasMore ? items[items.length - 1]!.id : null,
      hasMore,
    };
  },
});

const getArticle = defineQuillsRoute({
  method: "get",
  path: "/help-center/articles/{articleId}",
  operationId: "getQuillsHelpCenterArticle",
  summary: "Get a help-center article, drafts included",
  description:
    "Gets one live article in any publish state, with its default-locale Markdown body, category and author. A deleted article is not found. Requires the `quills:read` permission.",
  action: "read",
  params: articleParams,
  response: article,
  responseDescription: "The article",
  errors: { 404: "Article not found or deleted" },
  handler: ({ db, params }) => articleById(db, params.articleId),
});

const createArticle = defineQuillsRoute({
  method: "post",
  path: "/help-center/articles",
  operationId: "createQuillsHelpCenterArticle",
  summary: "Create a draft help-center article",
  description:
    "Creates an article as a draft; publish it later with `updateQuillsHelpCenterArticle`. The caller is the author. Without a category, the article is filed under General, which is created on first use. Without a slug, one is made from the title; a taken slug gets a numeric suffix. Records a `help_center.article_created` event. Requires the `quills:create` permission.",
  action: "create",
  body: z.object(fields),
  response: article,
  responseDescription: "The created article",
  errors: {
    404: "Category or a segment not found, or deleted",
    409: "No free slug was found, a concurrent create took it, or the General category is being created (retry)",
  },
  event: (_input, result) => ({
    type: "help_center.article_created",
    entityType: "article",
    entityId: result.id,
  }),
  handler: async ({ db, actor, body }) => {
    await requireSegments(db, body.segmentIds);
    const categoryId = body.categoryId
      ? await requireCategory(db, body.categoryId)
      : await defaultCategoryId(db);
    const value = await freeSlug(
      body.slug ?? slugify(body.title, "article"),
      slugTaken(db),
    );
    const [row] = await db
      .insert(helpCenterArticles)
      .values({
        categoryId,
        title: body.title,
        content: body.content,
        slug: value,
        description: body.description || null,
        position: body.position ?? null,
        segmentIds: body.segmentIds ?? [],
        principalId: actor.principalId,
      })
      .onConflictDoNothing()
      .returning({ id: helpCenterArticles.id });
    if (!row) throw conflict("The slug is taken");
    return articleById(db, row.id);
  },
});

const updateArticle = defineQuillsRoute({
  method: "patch",
  path: "/help-center/articles/{articleId}",
  operationId: "updateQuillsHelpCenterArticle",
  summary: "Update, move, publish or unpublish a help-center article",
  description:
    "Changes the fields that are sent; send at least one. Setting `categoryId` moves the article. `published: true` publishes a draft now (a scheduled article keeps its schedule); `false` returns a published or scheduled article to draft. Records `help_center.article_published` or `help_center.article_unpublished` when the publish state changes, otherwise `help_center.article_updated`. When auto-translate is on and the help center has additional locales, the publish event carries the auto-translate request for draft translations; no translation runs in the request. Requires the `quills:update` permission.",
  action: "update",
  params: articleParams,
  body: z
    .object({
      ...fields,
      title: fields.title.optional(),
      content: fields.content.optional(),
      published: z.boolean().optional().openapi({
        description:
          "`true`: publish a draft now. `false`: return a published or scheduled article to draft. Left out: no change to the publish state.",
      }),
    })
    .refine(someField, "Change at least one field"),
  response: changed,
  responseDescription: "The updated article",
  errors: {
    404: "Article, category or a segment not found, or deleted",
    409: "No free slug was found, or a concurrent update took it",
  },
  event: (_input, result) => ({
    type: result.transition
      ? (`help_center.article_${result.transition}` as const)
      : "help_center.article_updated",
    entityType: "article",
    entityId: result.id,
    payload: (result.autoTranslateRequested
      ? { autoTranslate: "requested" }
      : {}) as Record<string, string>,
  }),
  handler: async ({ db, params: { articleId }, body }) => {
    // Category before article: the lock order of reorders and category deletes.
    if (body.categoryId) await requireCategory(db, body.categoryId);
    const [current] = await db
      .select({ publishedAt: helpCenterArticles.publishedAt })
      .from(helpCenterArticles)
      .where(live(articleId))
      .for("update");
    if (!current) throw notFound("Article");
    await requireSegments(db, body.segmentIds);
    const value =
      body.slug && (await freeSlug(body.slug, slugTaken(db, articleId)));
    const transition =
      body.published === true && !current.publishedAt
        ? ("published" as const)
        : body.published === false && current.publishedAt
          ? ("unpublished" as const)
          : null;
    await db
      .update(helpCenterArticles)
      .set({
        categoryId: body.categoryId,
        title: body.title,
        content: body.content,
        // An imported rich body would otherwise outlive the new text.
        contentJson: body.content === undefined ? undefined : null,
        slug: value || undefined,
        description:
          body.description === undefined ? undefined : body.description || null,
        position: body.position,
        segmentIds: body.segmentIds,
        publishedAt:
          transition === "published"
            ? new Date()
            : transition === "unpublished"
              ? null
              : undefined,
        updatedAt: new Date(),
      })
      .where(live(articleId))
      .catch((error) => rethrowUnique(error, "The slug is taken"));
    const config = transition === "published" ? await readConfig(db) : null;
    return {
      ...(await articleById(db, articleId)),
      transition,
      autoTranslateRequested: Boolean(
        config?.autoTranslate.enabled && config.locales.additional.length,
      ),
    };
  },
});

const deleteArticle = defineQuillsRoute({
  method: "delete",
  path: "/help-center/articles/{articleId}",
  operationId: "deleteQuillsHelpCenterArticle",
  summary: "Delete a help-center article",
  description:
    "Soft-deletes an article; it can be restored for 30 days. Redirect rules that point at the article are removed for good. Records a `help_center.article_deleted` event. Requires the `quills:delete` permission.",
  action: "delete",
  params: articleParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted article",
      example: "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
    }),
  }),
  responseDescription: "The deleted article",
  errors: { 404: "Article not found or already deleted" },
  event: ({ params }) => ({
    type: "help_center.article_deleted",
    entityType: "article",
    entityId: params.articleId,
  }),
  handler: async ({ db, params: { articleId } }) => {
    const [row] = await db
      .update(helpCenterArticles)
      .set({ deletedAt: new Date() })
      .where(live(articleId))
      .returning({ id: helpCenterArticles.id });
    if (!row) throw notFound("Article");
    await deleteRedirectRules(db, "article", [row.id]);
    return row;
  },
});

const restoreArticle = defineQuillsRoute({
  method: "post",
  path: "/help-center/articles/{articleId}/restore",
  operationId: "restoreQuillsHelpCenterArticle",
  summary: "Restore a deleted help-center article",
  description:
    "Restores a deleted article within 30 days of its deletion. Its category must be live, so restore a deleted category first. The URL ID and publish state are unchanged; redirect rules removed by the delete do not come back. Records a `help_center.article_restored` event. Requires the `quills:delete` permission.",
  action: "delete",
  params: articleParams,
  response: article,
  responseDescription: "The restored article",
  errors: {
    404: "Article not found",
    409: "The article is not deleted, was deleted more than 30 days ago, or its category is deleted",
  },
  event: ({ params }) => ({
    type: "help_center.article_restored",
    entityType: "article",
    entityId: params.articleId,
  }),
  handler: async ({ db, params: { articleId } }) => {
    const [row] = await db
      .select({
        deletedAt: helpCenterArticles.deletedAt,
        categoryId: helpCenterArticles.categoryId,
      })
      .from(helpCenterArticles)
      .where(eq(helpCenterArticles.id, articleId));
    if (!row) throw notFound("Article");
    // A restored article needs a live category, as a restored category needs a live parent.
    const [category] = await db
      .select({ id: helpCenterCategories.id })
      .from(helpCenterCategories)
      .where(
        and(
          eq(helpCenterCategories.id, row.categoryId),
          isNull(helpCenterCategories.deletedAt),
        ),
      )
      .for("no key update");
    if (!category) throw conflict("Restore the article's category first");
    const [locked] = await db
      .select({ deletedAt: helpCenterArticles.deletedAt })
      .from(helpCenterArticles)
      .where(eq(helpCenterArticles.id, articleId))
      .for("update");
    if (!locked?.deletedAt) throw conflict("The article is not deleted");
    if (locked.deletedAt < restoreCutoff())
      throw conflict(
        "Articles can only be restored within 30 days of deletion",
      );
    await db
      .update(helpCenterArticles)
      .set({ deletedAt: null, updatedAt: new Date() })
      .where(eq(helpCenterArticles.id, articleId));
    return articleById(db, articleId);
  },
});

const reorderArticles = defineQuillsRoute({
  method: "put",
  path: "/help-center/categories/{categoryId}/articles/order",
  operationId: "reorderQuillsHelpCenterArticles",
  summary: "Reorder the articles in a category",
  description:
    "Sets the order of the live articles filed directly in a category. Send each of them once, in the new order; each article's position becomes its index in the list. A partial or stale list changes nothing. Records a `help_center.articles_reordered` event. Requires the `quills:update` permission.",
  action: "update",
  params: categoryParams,
  body: z.object({
    articleIds: orderList("article").openapi({
      description:
        "Every live article of the category, each once, first to last (1 to 500 IDs)",
      example: [
        "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
        "article_01jd3w8x0y2z4a6b8c0d2e4f6g",
      ],
    }),
  }),
  response: z.object({
    articleIds: z.array(z.string()).openapi({
      description: "The article IDs in their new order",
      example: [
        "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
        "article_01jd3w8x0y2z4a6b8c0d2e4f6g",
      ],
    }),
  }),
  responseDescription: "The new order",
  errors: {
    404: "Category not found or deleted, or an ID is not a live article of the category",
    409: "The list leaves out a live article of the category",
  },
  event: ({ params, body }) => ({
    type: "help_center.articles_reordered",
    entityType: "help_center_category",
    entityId: params.categoryId,
    payload: { count: String(body.articleIds.length) },
  }),
  handler: async ({ db, params: { categoryId }, body: { articleIds } }) => {
    await requireCategory(db, categoryId);
    const rows = await db
      .select({ id: helpCenterArticles.id })
      .from(helpCenterArticles)
      .where(
        and(
          eq(helpCenterArticles.categoryId, categoryId),
          isNull(helpCenterArticles.deletedAt),
        ),
      )
      .orderBy(asc(helpCenterArticles.id))
      .for("update");
    checkOrder(
      articleIds,
      rows.map((row) => row.id),
    );
    await db
      .update(helpCenterArticles)
      .set({ position: positionCase(helpCenterArticles.id, articleIds) })
      .where(inArray(helpCenterArticles.id, articleIds));
    return { articleIds };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listArticles)
  .openapi(...getArticle)
  .openapi(...createArticle)
  .openapi(...updateArticle)
  .openapi(...deleteArticle)
  .openapi(...restoreArticle)
  .openapi(...reorderArticles);
