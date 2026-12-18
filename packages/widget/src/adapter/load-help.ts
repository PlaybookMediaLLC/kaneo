import type { Api } from "./api.js";
import { toArticle, type ApiArticle } from "./map.js";
import type { HelpArticle, HelpCategory } from "../ui/types.js";

const buildQuery = (values: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) params.set(key, String(value));
  }
  const str = params.toString();
  return str ? `?${str}` : "";
};

export async function loadHelpSurface(
  api: Api,
  locale: string | undefined,
  limit: number,
  signal?: AbortSignal,
): Promise<{ articles: HelpArticle[]; categories: HelpCategory[] }> {
  const articlesRes = await api.request<{ articles: ApiArticle[] }>(
    "GET",
    `/widget/help/articles${buildQuery({ limit, locale })}`,
    undefined,
    signal,
  );
  const articles = articlesRes.articles.map(toArticle);
  if (!articles.length) return { articles, categories: [] };
  const categoriesRes = await api
    .request<{
      categories: Array<{
        id: string;
        slug: string;
        name: string;
        description?: string | null;
        icon?: string | null;
        articleCount: number;
      }>;
    }>(
      "GET",
      `/widget/help/categories${buildQuery({ locale })}`,
      undefined,
      signal,
    )
    .catch(() => ({ categories: [] }));
  return {
    articles,
    categories: (categoriesRes.categories ?? []).map((cat) => ({
      id: cat.id,
      slug: cat.slug,
      name: cat.name,
      ...(cat.description ? { description: cat.description } : {}),
      ...(cat.icon ? { icon: cat.icon } : {}),
      articleCount: cat.articleCount,
    })),
  };
}

/** An article with its body, by ID or slug. */
export async function loadArticle(
  api: Api,
  ref: string,
  locale?: string,
  signal?: AbortSignal,
) {
  return toArticle(
    await api.request<ApiArticle>(
      "GET",
      `/widget/help/articles/${encodeURIComponent(ref)}${buildQuery({ locale })}`,
      undefined,
      signal,
    ),
  );
}
