import { useDroppable } from "@dnd-kit/core";
import {
  ArrowRightLeft,
  BarChart3,
  BookOpen,
  Clock,
  Plus,
  Settings,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import { buildCategoryTree } from "../../../core/help-center-tree";
import { Button, cn } from "../../../ui/upstream";
import type { HelpCenterDragItem } from "../category-dnd";
import type { HelpCenterTab } from "../help-center-search";
import { CategoryTreeBranch } from "./category-tree-branch";
import { DeletedCategoriesList } from "./deleted-categories-list";

type Category = ListHelpCenterCategoriesResponse["categories"][number];
type SecondaryTab = Exclude<HelpCenterTab, "articles">;

const SECONDARY_TABS: readonly {
  id: SecondaryTab;
  icon: typeof ArrowRightLeft;
  labelKey:
    | "team-help-center.categoryTree.redirects"
    | "content-admin.hc.tabs.insights"
    | "content-admin.hc.tabs.freshness"
    | "content-admin.hc.tabs.settings";
}[] = [
  {
    id: "redirects",
    icon: ArrowRightLeft,
    labelKey: "team-help-center.categoryTree.redirects",
  },
  {
    id: "insights",
    icon: BarChart3,
    labelKey: "content-admin.hc.tabs.insights",
  },
  { id: "freshness", icon: Clock, labelKey: "content-admin.hc.tabs.freshness" },
  {
    id: "settings",
    icon: Settings,
    labelKey: "content-admin.hc.tabs.settings",
  },
];

export interface CategorySidebarProps {
  categories: readonly Category[];
  deletedCategories: readonly Category[];
  selectedCategoryId?: string;
  showTrash: boolean;
  activeTab: HelpCenterTab;
  canManage: boolean;
  restoringCategoryId?: string | null;
  onSelectAll: () => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectTrash: () => void;
  onSelectTab: (tab: SecondaryTab) => void;
  onCreateCategory: (parentId: string | null) => void;
  onEditCategory: (category: Category) => void;
  onDeleteCategory: (category: Category) => void;
  onRestoreCategory: (category: Category) => void;
  onReorderSiblings: (parentId: string | null, ids: string[]) => void;
  onMoveToRoot: (categoryId: string) => void;
}

const navClass = (active: boolean) =>
  cn(
    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors text-start",
    active
      ? "bg-accent text-accent-foreground font-medium"
      : "text-foreground hover:bg-accent/50",
  );

/** Left category tree sidebar with Trash, secondary tabs, nested DnD categories, and deleted category restore. */
export function CategorySidebar(props: CategorySidebarProps) {
  const { t } = useTranslation("quills");
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const tree = buildCategoryTree(props.categories);
  const rootDrop = useDroppable({
    id: "hc-root-drop",
    data: { type: "root-drop" } satisfies HelpCenterDragItem,
    disabled: !props.canManage,
  });
  const toggleCollapse = (id: string) =>
    setCollapsed((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const isSubTab = props.activeTab !== "articles";
  const isAll = !props.selectedCategoryId && !props.showTrash && !isSubTab;

  return (
    <aside
      aria-label={t("team-help-center.categoryTree.label")}
      className="flex w-64 shrink-0 flex-col gap-3 overflow-y-auto border-e border-border bg-muted/20 p-3"
    >
      <div className="grid gap-0.5">
        <button
          type="button"
          ref={rootDrop.setNodeRef}
          aria-current={isAll ? "page" : undefined}
          className={cn(navClass(isAll), rootDrop.isOver && "ring-1 ring-ring")}
          onClick={props.onSelectAll}
        >
          <BookOpen
            aria-hidden="true"
            className="size-4 text-muted-foreground"
          />
          <span>{t("team-help-center.categoryTree.allArticles")}</span>
        </button>
        <button
          type="button"
          aria-current={props.showTrash ? "page" : undefined}
          className={navClass(props.showTrash)}
          onClick={props.onSelectTrash}
        >
          <Trash2 aria-hidden="true" className="size-4 text-muted-foreground" />
          <span>{t("team-help-center.categoryTree.trash")}</span>
        </button>
        {SECONDARY_TABS.map(({ id, icon: Icon, labelKey }) => {
          const active = props.activeTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? "page" : undefined}
              className={navClass(active)}
              onClick={() => props.onSelectTab(id)}
            >
              <Icon
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              <span>{t(labelKey)}</span>
            </button>
          );
        })}
      </div>
      <div className="grid gap-1.5 border-t border-border pt-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("team-help-center.categoryTree.categoriesHeading")}
          </h2>
          {props.canManage ? (
            <Button
              size="xs"
              variant="ghost"
              aria-label={t("team-help-center.categoryTree.newCategory")}
              onClick={() => props.onCreateCategory(null)}
            >
              <Plus aria-hidden="true" />
            </Button>
          ) : null}
        </div>
        {tree.length ? (
          <CategoryTreeBranch
            parentId={null}
            nodes={tree}
            collapsed={collapsed}
            selectedCategoryId={props.selectedCategoryId}
            showTrash={props.showTrash}
            showRedirects={isSubTab}
            canManage={props.canManage}
            onSelectCategory={props.onSelectCategory}
            onToggleCollapse={toggleCollapse}
            onCreateCategory={props.onCreateCategory}
            onEditCategory={props.onEditCategory}
            onDeleteCategory={props.onDeleteCategory}
            onReorderSiblings={props.onReorderSiblings}
            onMoveToRoot={props.onMoveToRoot}
          />
        ) : (
          <p className="px-2 text-xs text-muted-foreground">
            {t("team-help-center.categoryTree.empty")}
          </p>
        )}
      </div>
      {props.showTrash ? (
        <DeletedCategoriesList
          categories={props.deletedCategories}
          canManage={props.canManage}
          restoringCategoryId={props.restoringCategoryId}
          onRestore={props.onRestoreCategory}
        />
      ) : null}
    </aside>
  );
}
