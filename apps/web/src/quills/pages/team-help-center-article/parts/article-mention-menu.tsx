import { useTranslation } from "react-i18next";
import type { ListHelpCenterArticlesResponse } from "../../../api/team/list-help-center-articles";
import { Badge } from "../../../ui/upstream";

type ListedArticle = ListHelpCenterArticlesResponse["articles"][number];

export interface ArticleMentionMenuProps {
  query: string;
  articles: readonly ListedArticle[];
  currentArticleId?: string;
  onSelect: (article: ListedArticle) => void;
}

/** `@` article-linking menu for inserting cross-links to other workspace help articles. */
export function ArticleMentionMenu({
  query,
  articles,
  currentArticleId,
  onSelect,
}: ArticleMentionMenuProps) {
  const { t } = useTranslation("quills");
  const needle = query.trim().toLowerCase();
  const matches = articles
    .filter((item) => item.id !== currentArticleId)
    .filter(
      (item) =>
        !needle ||
        item.title.toLowerCase().includes(needle) ||
        item.category.name.toLowerCase().includes(needle),
    )
    .slice(0, 8);

  return (
    <div
      role="listbox"
      aria-label={t("team-help-center.mention.menuLabel")}
      className="grid max-w-sm gap-0.5 rounded-lg border border-border bg-popover p-1.5 shadow-md"
    >
      {matches.length ? (
        matches.map((article) => (
          <button
            key={article.id}
            type="button"
            role="option"
            aria-selected={false}
            className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-start text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            onClick={() => onSelect(article)}
          >
            <span className="min-w-0 flex-1 truncate">{article.title}</span>
            <Badge variant="outline" className="shrink-0">
              {article.category.name}
            </Badge>
          </button>
        ))
      ) : (
        <p className="px-2.5 py-1.5 text-xs text-muted-foreground">
          {t("team-help-center.mention.empty")}
        </p>
      )}
    </div>
  );
}
