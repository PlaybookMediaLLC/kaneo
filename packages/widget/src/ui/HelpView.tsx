import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon.js";
import { helpIconFor } from "./help-icons.js";
import { SearchField } from "./SearchField.js";
import { searchArticles, articleExcerpt, articleText } from "./search.js";
import { HighlightedText } from "./HighlightedText.js";
import type { HelpArticle, HelpCategory, HelpFilters } from "./types.js";
import { useT } from "./i18n/useT.js";

function buildCategoryRows(
  articles: readonly HelpArticle[],
  categories?: readonly HelpCategory[],
) {
  const counts = new Map<string, number>();
  for (const article of articles) {
    counts.set(article.category, (counts.get(article.category) ?? 0) + 1);
  }
  const seen = new Set<string>();
  const rows: Array<{
    key: string;
    name: string;
    slug?: string | null;
    icon?: string | null;
    count: number;
  }> = [];
  for (const cat of categories ?? []) {
    const count = counts.get(cat.name) ?? 0;
    if (count <= 0) continue;
    seen.add(cat.name);
    rows.push({
      key: cat.id,
      name: cat.name,
      slug: cat.slug,
      icon: cat.icon,
      count,
    });
  }
  for (const [name, count] of counts) {
    if (seen.has(name)) continue;
    rows.push({ key: name, name, count });
  }
  return rows;
}

export function HelpView({
  articles,
  categories: serverCategories,
  onOpen,
  filters,
  onFilters,
  onSearch,
  onSearchClick,
}: {
  articles: readonly HelpArticle[];
  categories?: readonly HelpCategory[];
  onOpen: (id: string) => void;
  filters: HelpFilters;
  onFilters: (filters: HelpFilters) => void;
  onSearch?: (
    query: string,
    signal?: AbortSignal,
  ) => Promise<{ queryId: string | null; articles: HelpArticle[] }>;
  onSearchClick?: (queryId: string, articleId: string) => void;
}) {
  const t = useT();
  const { query, category } = filters;
  const search = useRef<HTMLInputElement>(null);
  const term = query.trim().toLowerCase();
  const [remote, setRemote] = useState<{
    term: string;
    queryId: string | null;
    articles: HelpArticle[];
  } | null>(null);

  const onSearchRef = useRef(onSearch);
  onSearchRef.current = onSearch;

  useEffect(() => {
    if (!onSearchRef.current || !term) {
      setRemote(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const searchFn = onSearchRef.current;
      if (!searchFn) return;
      void searchFn(query.trim(), controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) {
            setRemote({
              term,
              queryId: res.queryId,
              articles: res.articles,
            });
          }
        })
        .catch(() => {
          // Fall back to local search when offline or aborted.
        });
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, term]);

  const categories = buildCategoryRows(articles, serverCategories);
  const localFiltered = searchArticles(articles, query, category);
  const usingRemote = Boolean(term && remote && remote.term === term);
  const filtered = usingRemote
    ? remote!.articles.filter(
        (article) => !category || article.category === category,
      )
    : localFiltered;

  return (
    <div className="qb-list-view">
      <h1>{t("Help & Support")}</h1>
      <SearchField
        label={t("Search for help")}
        value={query}
        onChange={(query) => onFilters({ ...filters, query })}
        inputRef={search}
      />
      {category && (
        <button
          type="button"
          className="qb-category-back"
          onClick={() => {
            onFilters({ ...filters, category: null });
            search.current?.focus();
          }}
        >
          <Icon name="back" />
          {t("All categories")}
        </button>
      )}
      {!term && !category
        ? categories.map((item) => (
            <button
              type="button"
              className="qb-help-row"
              key={item.key}
              onClick={() => {
                onFilters({ ...filters, category: item.name });
                search.current?.focus();
              }}
            >
              <span className="qb-category-icon">
                <Icon name={helpIconFor(item.icon, item.slug, item.name)} />
              </span>
              <span>{item.name}</span>
              <small>{item.count}</small>
              <Icon name="chevron" />
            </button>
          ))
        : filtered.map((article) => (
            <button
              type="button"
              className="qb-help-row"
              key={article.id}
              onClick={() => {
                if (usingRemote && remote?.queryId && onSearchClick) {
                  onSearchClick(remote.queryId, article.id);
                }
                onOpen(article.id);
              }}
            >
              <span className="qb-category-icon">
                <Icon name="help" />
              </span>
              <span>
                <HighlightedText text={article.title} query={query} />
                {term && (
                  <small className="qb-search-excerpt">
                    <HighlightedText
                      text={articleExcerpt(articleText(article), query)}
                      query={query}
                    />
                  </small>
                )}
              </span>
              <Icon name="chevron" />
            </button>
          ))}
      {(!term && !category ? !categories.length : !filtered.length) && (
        <HelpEmptyState hasTerm={Boolean(term)} />
      )}
    </div>
  );
}

function HelpEmptyState({ hasTerm }: { hasTerm: boolean }) {
  const t = useT();
  return (
    <div className="qb-empty" role={hasTerm ? "status" : undefined}>
      <span className="qb-empty-icon">
        <Icon name={hasTerm ? "search" : "help"} />
      </span>
      <h2>
        {hasTerm
          ? t("No articles match your search.")
          : t("No help articles yet.")}
      </h2>
      <p>
        {hasTerm
          ? t("Try another word or clear your search.")
          : t("Check back here for guides and answers.")}
      </p>
    </div>
  );
}
