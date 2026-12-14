import {
  ArrowDown,
  ArrowUp,
  Folder,
  Pencil,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge, Button, cn } from "../../../ui/upstream";
import type { CategoryTreeNode } from "../hc-category-tree";

const INDENT = ["ps-2", "ps-5", "ps-8"] as const;

export interface HcCategoryRowProps {
  node: CategoryTreeNode;
  selected: boolean;
  showTrash: boolean;
  canManage: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRestore: () => void;
  onMove: (direction: -1 | 1) => void;
}

export function HcCategoryRow({
  node,
  selected,
  showTrash,
  canManage,
  onSelect,
  onEdit,
  onDelete,
  onRestore,
  onMove,
}: HcCategoryRowProps) {
  const { t } = useTranslation("quills");
  const { category, depth, siblingIndex, siblingCount } = node;

  return (
    <li
      className={cn(
        "group flex items-center gap-1 rounded-lg pe-1 py-1 text-sm",
        INDENT[depth] ?? "ps-2",
        selected && !showTrash
          ? "bg-accent font-medium text-foreground"
          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
      )}
    >
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        onClick={() => !showTrash && onSelect()}
      >
        <Folder className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{category.name}</span>
        <Badge variant="secondary" size="sm">
          {category.recursiveArticleCount}
        </Badge>
      </button>
      {canManage ? (
        <div className="flex shrink-0 items-center gap-0.5">
          {showTrash ? (
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label={t("content-admin.hc.categories.restore")}
              onClick={onRestore}
            >
              <RotateCcw className="size-3" aria-hidden="true" />
            </Button>
          ) : (
            <>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                disabled={siblingIndex === 0}
                aria-label={t("content-admin.hc.categories.moveUp")}
                onClick={() => onMove(-1)}
              >
                <ArrowUp className="size-3" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                disabled={siblingIndex >= siblingCount - 1}
                aria-label={t("content-admin.hc.categories.moveDown")}
                onClick={() => onMove(1)}
              >
                <ArrowDown className="size-3" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={t("content-admin.hc.categories.editTitle")}
                onClick={onEdit}
              >
                <Pencil className="size-3" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={t("content-admin.hc.categories.delete")}
                onClick={onDelete}
              >
                <Trash2 className="size-3" aria-hidden="true" />
              </Button>
            </>
          )}
        </div>
      ) : null}
    </li>
  );
}
