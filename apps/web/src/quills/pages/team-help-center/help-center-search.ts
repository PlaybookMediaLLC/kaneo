import { z } from "zod";
import type { ListHelpCenterArticlesResponse } from "../../api/team/list-help-center-articles";

export type ListedArticle = ListHelpCenterArticlesResponse["articles"][number];

export type HelpCenterGroupBy = "none" | "category" | "status";
export type HelpCenterOrderBy =
  | "updated"
  | "newest"
  | "oldest"
  | "views"
  | "manual";

export const helpCenterSearchSchema = z.object({
  categoryId: z.string().optional().catch(undefined),
  status: z.enum(["all", "draft", "published"]).optional().catch(undefined),
  deleted: z
    .union([
      z.boolean(),
      z.enum(["true", "false"]).transform((value) => value === "true"),
    ])
    .optional()
    .catch(undefined),
  q: z.string().optional().catch(undefined),
  tab: z
    .enum(["articles", "redirects", "insights", "freshness", "settings"])
    .optional()
    .catch(undefined),
});

export type HelpCenterTab =
  | "articles"
  | "redirects"
  | "insights"
  | "freshness"
  | "settings";
export type HelpCenterSearch = z.infer<typeof helpCenterSearchSchema>;

export interface ArticleGroup {
  id: string;
  label: string;
  items: readonly ListedArticle[];
}

export interface GroupLabels {
  all: string;
  draft: string;
  published: string;
  scheduled: string;
}

const statusOrder: Record<ListedArticle["status"], number> = {
  published: 0,
  scheduled: 1,
  draft: 2,
};

function compareArticles(
  left: ListedArticle,
  right: ListedArticle,
  orderBy: HelpCenterOrderBy,
): number {
  if (orderBy === "manual") {
    const a = left.position ?? Number.MAX_SAFE_INTEGER;
    const b = right.position ?? Number.MAX_SAFE_INTEGER;
    if (a !== b) return a - b;
    return left.createdAt.localeCompare(right.createdAt);
  }
  if (orderBy === "views") {
    if (left.viewCount !== right.viewCount)
      return right.viewCount - left.viewCount;
    return right.updatedAt.localeCompare(left.updatedAt);
  }
  if (orderBy === "oldest") {
    return left.createdAt.localeCompare(right.createdAt);
  }
  if (orderBy === "newest") {
    return right.createdAt.localeCompare(left.createdAt);
  }
  return right.updatedAt.localeCompare(left.updatedAt);
}

/** Extracts distinct authors present in the loaded articles, sorted by name. */
export function uniqueAuthors(
  articles: readonly ListedArticle[],
): { id: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const article of articles) {
    if (article.author) seen.set(article.author.id, article.author.name);
  }
  return [...seen.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

/** Filters by optional author, sorts according to `orderBy`, and groups by `groupBy`. */
export function groupAndSortArticles(
  articles: readonly ListedArticle[],
  options: {
    groupBy: HelpCenterGroupBy;
    orderBy: HelpCenterOrderBy;
    authorId?: string | null;
    labels: GroupLabels;
  },
): ArticleGroup[] {
  const filtered = options.authorId
    ? articles.filter((item) => item.author?.id === options.authorId)
    : [...articles];
  const sorted = [...filtered].sort((left, right) =>
    compareArticles(left, right, options.orderBy),
  );
  if (!sorted.length) return [];
  if (options.groupBy === "none") {
    return [{ id: "all", label: options.labels.all, items: sorted }];
  }
  if (options.groupBy === "status") {
    const buckets = new Map<ListedArticle["status"], ListedArticle[]>();
    for (const item of sorted) {
      const list = buckets.get(item.status) ?? [];
      list.push(item);
      buckets.set(item.status, list);
    }
    return [...buckets.entries()]
      .sort(([a], [b]) => statusOrder[a] - statusOrder[b])
      .map(([status, items]) => ({
        id: status,
        label: options.labels[status],
        items,
      }));
  }
  const byCategory = new Map<
    string,
    { label: string; items: ListedArticle[] }
  >();
  for (const item of sorted) {
    const bucket = byCategory.get(item.category.id) ?? {
      label: item.category.name,
      items: [],
    };
    bucket.items.push(item);
    byCategory.set(item.category.id, bucket);
  }
  return [...byCategory.entries()]
    .sort(([, left], [, right]) => left.label.localeCompare(right.label))
    .map(([id, bucket]) => ({ id, label: bucket.label, items: bucket.items }));
}
