import { RotateCcw, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterArticlesResponse } from "../../../api/team/list-help-center-articles";
import { Button, StatusBadge } from "../../../ui/upstream";

type ArticleRowItem = ListHelpCenterArticlesResponse["articles"][number];

export interface HcArticleRowProps {
  item: ArticleRowItem;
  showTrash: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onRestore: () => void;
}

export function HcArticleRow({
  item,
  showTrash,
  onEdit,
  onDelete,
  onRestore,
}: HcArticleRowProps) {
  const { t } = useTranslation("quills");
  const published = item.status === "published";

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <button
        type="button"
        disabled={showTrash}
        onClick={onEdit}
        className="min-w-0 flex-1 text-left"
      >
        <div className="flex items-center gap-2">
          <span className="truncate font-medium text-sm text-foreground">
            {item.title}
          </span>
          <StatusBadge tone={published ? "success" : "neutral"}>
            {t(
              published
                ? "content-admin.hc.status.published"
                : "content-admin.hc.status.draft",
            )}
          </StatusBadge>
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {item.category.name}
        </p>
      </button>
      <div className="flex shrink-0 items-center gap-1">
        {showTrash ? (
          <Button type="button" size="xs" variant="outline" onClick={onRestore}>
            <RotateCcw className="size-3" aria-hidden="true" />
            {t("content-admin.hc.articles.restore")}
          </Button>
        ) : (
          <>
            <Button type="button" size="xs" variant="outline" onClick={onEdit}>
              {t("content-admin.common.edit")}
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label={t("content-admin.common.delete")}
              onClick={onDelete}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
