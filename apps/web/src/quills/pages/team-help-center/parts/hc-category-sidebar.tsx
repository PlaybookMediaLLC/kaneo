import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, cn } from "../../../ui/upstream";
import {
  flattenCategoryTree,
  type HelpCenterCategoryItem,
} from "../hc-category-tree";
import { HcCategoryRow } from "./hc-category-row";

export interface HcCategorySidebarProps {
  categories: HelpCenterCategoryItem[];
  selectedCategoryId: string | null;
  showTrash: boolean;
  canManage: boolean;
  onSelect: (categoryId: string | null) => void;
  onToggleTrash: (trash: boolean) => void;
  onCreate: () => void;
  onEdit: (category: HelpCenterCategoryItem) => void;
  onDelete: (categoryId: string) => void;
  onRestore: (categoryId: string) => void;
  onMove: (categoryId: string, direction: -1 | 1) => void;
}

export function HcCategorySidebar(props: HcCategorySidebarProps) {
  const { t } = useTranslation("quills");
  const nodes = flattenCategoryTree(props.categories);

  return (
    <aside className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t("content-admin.hc.categories.heading")}
        </h2>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="xs"
            variant={props.showTrash ? "secondary" : "ghost"}
            onClick={() => props.onToggleTrash(!props.showTrash)}
          >
            {t(
              props.showTrash
                ? "content-admin.hc.categories.viewLive"
                : "content-admin.hc.categories.viewTrash",
            )}
          </Button>
          {props.canManage && !props.showTrash ? (
            <Button
              type="button"
              size="icon-xs"
              variant="outline"
              aria-label={t("content-admin.hc.categories.createTitle")}
              onClick={props.onCreate}
            >
              <Plus className="size-3.5" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>

      {!props.showTrash ? (
        <button
          type="button"
          onClick={() => props.onSelect(null)}
          className={cn(
            "flex items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm transition-colors",
            props.selectedCategoryId === null
              ? "bg-accent font-medium text-foreground"
              : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
          )}
        >
          <span>{t("content-admin.hc.categories.allArticles")}</span>
        </button>
      ) : null}

      <ul className="flex flex-col gap-0.5">
        {nodes.map((node) => (
          <HcCategoryRow
            key={node.category.id}
            node={node}
            selected={props.selectedCategoryId === node.category.id}
            showTrash={props.showTrash}
            canManage={props.canManage}
            onSelect={() => props.onSelect(node.category.id)}
            onEdit={() => props.onEdit(node.category)}
            onDelete={() => props.onDelete(node.category.id)}
            onRestore={() => props.onRestore(node.category.id)}
            onMove={(dir) => props.onMove(node.category.id, dir)}
          />
        ))}
      </ul>
    </aside>
  );
}
