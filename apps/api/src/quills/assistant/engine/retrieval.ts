import { isTypeId } from "@kaneo/ids";
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import {
  and,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  or,
  sql,
  type AnyColumn,
} from "drizzle-orm";
import type { Database } from "../../framework/define-route";
import {
  assistantDocuments,
  assistantSnippets,
} from "../../../database/quills/schema/assistant";
import { assistantWebSources } from "../../../database/quills/schema/assistant-web-sources";
import { settings } from "../../../database/quills/schema/auth";
import {
  helpCenterArticles,
  helpCenterCategories,
} from "../../../database/quills/schema/kb";
import { articleLocale } from "./article-locale";
import { visibleArticle } from "../../content/public/help-center/visibility";
import { portalPaths } from "../../portal/paths";
import { publicUpdates } from "./public-updates";
import { exactDistance, vectorParam } from "./distance";

// Knowledge the assistant reads. The audience is the reader's ceiling: a teammate (copilot) sees
// published articles and public or team snippets; a widget visitor sees only published articles
// in public categories with no segment gate on the article or its category, and public snippets.
// Documents and fetched web pages are customer-answerable by design (the source's rule), so both
// ceilings read them when the knowledge setting allows documents.

export type Audience = "team" | "public";
export type Source = {
  type: "article" | "snippet" | "document" | "webpage" | "post" | "changelog";
  id: string;
  title: string;
  excerpt: string;
  url?: string;
  score?: number;
};
const LIMIT = 5;
const like = (query: string) =>
  `%${query.replace(/[\\%_]/g, "\\$&").slice(0, 200)}%`;
/** Any word of the query (up to eight words of three letters or more) in one of the columns. */
const anyWord = (query: string, ...columns: AnyColumn[]) => {
  const words = query
    .split(/\s+/)
    .filter((word) => word.length > 2)
    .slice(0, 8);
  return or(
    ...(words.length ? words : [query]).flatMap((word) =>
      columns.map((column) => ilike(column, like(word))),
    ),
  );
};

export async function searchArticles(
  db: Database,
  query: string,
  audience: Audience,
  near?: Near | null,
  sourceIds?: string[],
): Promise<Source[]> {
  const [ws] = await db
    .select({ slug: settings.workspaceId })
    .from(settings)
    .limit(1);
  const slug = ws?.slug ?? "";
  const locale = await articleLocale(db, audience);
  if (!locale) return [];
  const baseWhere = and(
    isNull(helpCenterArticles.deletedAt),
    // Exclude stale-flagged KB articles from AI grounding by default (#314).
    isNull(helpCenterArticles.staleFlaggedAt),
    audience === "public"
      ? visibleArticle([])
      : and(
          lte(helpCenterArticles.publishedAt, sql`now()`),
          isNull(helpCenterCategories.deletedAt),
        ),
  );
  const articleNear = nearTo(near, {
    embedding: helpCenterArticles.embedding,
    embeddingModel: helpCenterArticles.embeddingModel,
  });
  const selectFields = {
    id: helpCenterArticles.id,
    slug: helpCenterArticles.slug,
    urlId: helpCenterArticles.urlId,
    title: helpCenterArticles.title,
    excerpt: sql<string>`left(${helpCenterArticles.content}, 1200)`,
  };
  const match = sql`${helpCenterArticles.searchVector} @@ plainto_tsquery('english', ${query})`;
  const rows = await searchHybrid(
    articleNear
      ? () =>
          db
            .select(selectFields)
            .from(helpCenterArticles)
            .innerJoin(
              helpCenterCategories,
              eq(helpCenterCategories.id, helpCenterArticles.categoryId),
            )
            .where(and(baseWhere, articleNear.match))
            .orderBy(articleNear.order)
            .limit(LIMIT)
      : null,
    () =>
      db
        .select(selectFields)
        .from(helpCenterArticles)
        .innerJoin(
          helpCenterCategories,
          eq(helpCenterCategories.id, helpCenterArticles.categoryId),
        )
        .where(
          and(
            baseWhere,
            sourceIds
              ? inArray(
                  helpCenterArticles.id,
                  sourceIds.filter((id) => isTypeId(id, "article")),
                )
              : or(match, ilike(helpCenterArticles.title, like(query))),
          ),
        )
        .orderBy(
          desc(
            sql`ts_rank(${helpCenterArticles.searchVector}, plainto_tsquery('english', ${query}))`,
          ),
        )
        .limit(LIMIT),
  );
  return rows.map((row) => ({
    type: "article",
    id: row.id,
    title: row.title,
    excerpt: row.excerpt,
    url: slug
      ? portalPaths.helpCenterArticle(slug, locale, `${row.urlId}-${row.slug}`)
      : "",
  }));
}

/** The question's vector and the model that made it, for search by meaning. */
export type Near = { values: number[]; model: string };
/**
 * Below this cosine similarity a row is not near enough to the question. ponytail: one floor for
 * every model; the live eval (ai-eval/) measures it, so tune it there.
 */
const NEAR_SIMILARITY = 0.4;
/** Rows whose vector (from the same model) is near the question, nearest first. */
const nearTo = (
  near: Near | null | undefined,
  column: { embedding: AnyColumn; embeddingModel: AnyColumn },
) => {
  if (!near) return null;
  const distance = exactDistance(column.embedding, vectorParam(near.values));
  return {
    match: and(
      isNotNull(column.embedding),
      eq(column.embeddingModel, near.model),
      sql`${distance} <= ${1 - NEAR_SIMILARITY}`,
    ),
    order: sql`${distance} asc nulls last`,
  };
};

/**
 * What a customer may be told, by the customer agent's knowledge settings: published public
 * articles when `helpCenter` is on, then public snippets, and documents and web pages when
 * `documents` is on. Sequential on the single transaction client (pg runs one query at a time).
 */
export const publicSources = async (
  db: Database,
  knowledge: {
    helpCenter: boolean;
    documents: boolean;
    posts?: boolean;
    changelog?: boolean;
  },
  query: string,
  near?: Near | null,
  sourceIds?: string[],
): Promise<Source[]> => [
  ...(knowledge.helpCenter
    ? await searchArticles(db, query, "public", near, sourceIds)
    : []),
  ...(await searchKnowledge(db, query, "public", knowledge.documents, {
    near,
    sourceIds,
  })),
  ...(knowledge.posts || knowledge.changelog
    ? await publicUpdates(db, knowledge, query)
    : []),
];

/** Merges vector and lexical hits (vector first, deduped, capped at LIMIT). */
function mergeHits<T extends { id: string }>(
  semantic: readonly T[],
  lexical: readonly T[],
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of [...semantic, ...lexical]) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    out.push(row);
    if (out.length >= LIMIT) break;
  }
  return out;
}

/**
 * Runs vector (HNSW) and lexical branches separately so pgvector HNSW indexes are eligible,
 * then merges hits sequentially on the transaction client.
 */
async function searchHybrid<T extends { id: string }>(
  runSemantic: (() => Promise<T[]>) | null,
  runLexical: () => Promise<T[]>,
): Promise<T[]> {
  if (!runSemantic) return runLexical();
  const semantic = await runSemantic();
  if (semantic.length >= LIMIT) return semantic.slice(0, LIMIT);
  return mergeHits(semantic, await runLexical());
}

/**
 * Snippets within the audience, then documents and ready web pages when `documents` is on. A row
 * matches by its words, or, with `near`, by its meaning (an embedding near the question's).
 */
export async function searchKnowledge(
  db: Database,
  query: string,
  audience: Audience,
  documents: boolean,
  { near, sourceIds }: { near?: Near | null; sourceIds?: string[] } = {},
): Promise<Source[]> {
  const snippetNear = nearTo(near, assistantSnippets);
  const snippetBase = and(
    eq(assistantSnippets.enabled, true),
    inArray(
      assistantSnippets.audience,
      audience === "public" ? ["public"] : ["public", "team"],
    ),
  );
  const snippets = await searchHybrid(
    snippetNear
      ? () =>
          db
            .select({
              id: assistantSnippets.id,
              title: assistantSnippets.title,
              excerpt: sql<string>`left(${assistantSnippets.content}, 1200)`,
            })
            .from(assistantSnippets)
            .where(and(snippetBase, snippetNear.match))
            .orderBy(snippetNear.order, desc(assistantSnippets.updatedAt))
            .limit(LIMIT)
      : null,
    () =>
      db
        .select({
          id: assistantSnippets.id,
          title: assistantSnippets.title,
          excerpt: sql<string>`left(${assistantSnippets.content}, 1200)`,
        })
        .from(assistantSnippets)
        .where(
          and(
            snippetBase,
            sourceIds
              ? inArray(
                  assistantSnippets.id,
                  sourceIds.filter((id) => isTypeId(id, "assistant_snippet")),
                )
              : anyWord(
                  query,
                  assistantSnippets.title,
                  assistantSnippets.content,
                ),
          ),
        )
        .orderBy(desc(assistantSnippets.updatedAt))
        .limit(LIMIT),
  );
  const found: Source[] = snippets.map((row) => ({ type: "snippet", ...row }));
  if (!documents) return found;

  const documentNear = nearTo(near, assistantDocuments);
  const files = await searchHybrid(
    documentNear
      ? () =>
          db
            .select({
              id: assistantDocuments.id,
              title: assistantDocuments.title,
              excerpt: sql<string>`left(${assistantDocuments.content}, 1200)`,
            })
            .from(assistantDocuments)
            .where(
              and(isNull(assistantDocuments.deletedAt), documentNear.match),
            )
            .orderBy(documentNear.order, desc(assistantDocuments.createdAt))
            .limit(LIMIT)
      : null,
    () =>
      db
        .select({
          id: assistantDocuments.id,
          title: assistantDocuments.title,
          excerpt: sql<string>`left(${assistantDocuments.content}, 1200)`,
        })
        .from(assistantDocuments)
        .where(
          and(
            isNull(assistantDocuments.deletedAt),
            sourceIds
              ? inArray(
                  assistantDocuments.id,
                  sourceIds.filter((id) => isTypeId(id, "assistant_document")),
                )
              : anyWord(
                  query,
                  assistantDocuments.title,
                  assistantDocuments.content,
                ),
          ),
        )
        .orderBy(desc(assistantDocuments.createdAt))
        .limit(LIMIT),
  );

  const pages = await db
    .select({
      id: assistantWebSources.id,
      title: assistantWebSources.title,
      url: assistantWebSources.url,
      excerpt: sql<string>`left(${assistantWebSources.content}, 1200)`,
    })
    .from(assistantWebSources)
    .where(
      and(
        eq(assistantWebSources.enabled, true),
        ne(assistantWebSources.content, ""),
        anyWord(query, assistantWebSources.title, assistantWebSources.content),
      ),
    )
    .orderBy(desc(assistantWebSources.fetchedAt))
    .limit(LIMIT);

  return [
    ...found,
    ...files.map((row) => ({ type: "document" as const, ...row })),
    ...pages.map((row) => ({ type: "webpage" as const, ...row })),
  ];
}

export const formatSources = (sources: Source[]) =>
  sources.length
    ? sources
        .map(
          (source) =>
            `[${source.type}:${source.id}] ${source.title}\n${source.excerpt}`,
        )
        .join("\n\n")
    : "No results.";
