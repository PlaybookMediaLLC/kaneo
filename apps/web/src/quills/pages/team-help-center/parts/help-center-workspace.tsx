import { closestCenter, DndContext, DragOverlay } from "@dnd-kit/core";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import type { PortalProblem } from "../../../core/types";
import { TeamStateView } from "../../../team/team-state-view";
import { shiftArticleOrder, type HelpCenterDropAction } from "../category-dnd";
import type {
  ArticleGroup,
  HelpCenterTab,
  ListedArticle,
} from "../help-center-search";
import { useHelpCenterDnd } from "../use-help-center-dnd";
import { ArticleListPanel } from "./article-list-panel";
import { BulkArticleBar } from "./bulk-article-bar";
import { CategorySidebar } from "./category-sidebar";
import { HelpCenterSecondaryPanel } from "./help-center-secondary-panel";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

export interface HelpCenterWorkspaceProps {
  workspaceId: string;
  categories: readonly Category[];
  deletedCategories: readonly Category[];
  articles: readonly ListedArticle[];
  groups: readonly ArticleGroup[];
  orderedIds: readonly string[];
  selectedCategoryId?: string;
  isTrash: boolean;
  activeTab: HelpCenterTab;
  loading: boolean;
  problem: PortalProblem | null;
  actionProblem: PortalProblem | null;
  activeId: string | null;
  selectedIds: ReadonlySet<string>;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canManage: boolean;
  canReorderArticles: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  bulkBusy: boolean;
  restoringCategoryId: string | null;
  articleHref: (id: string) => string;
  onRetry: () => void;
  onSelectAll: () => void;
  onSelectCategory: (id: string) => void;
  onSelectTrash: () => void;
  onSelectTab: (tab: Exclude<HelpCenterTab, "articles">) => void;
  onCreateCategory: (parentId: string | null) => void;
  onEditCategory: (category: Category) => void;
  onDeleteCategory: (category: Category) => void;
  onRestoreCategory: (category: Category) => void;
  onDropAction: (action: HelpCenterDropAction) => void;
  onToggleSelect: (id: string, shift: boolean) => void;
  onClearSelection: () => void;
  onPeek: (id: string) => void;
  onOpenArticle: (id: string) => void;
  onCreateArticle: () => void;
  onDraft?: (term: string) => void;
  onLoadMore: () => void;
  onBulkPublish: () => void;
  onBulkUnpublish: () => void;
  onBulkMove: (categoryId: string) => void;
  onBulkDelete: () => void;
  onBulkRestore: () => void;
}

/** Drag-and-drop split workspace pairing CategorySidebar with ArticleListPanel or secondary tabs. */
export function HelpCenterWorkspace(props: HelpCenterWorkspaceProps) {
  const dnd = useHelpCenterDnd({
    categories: props.categories,
    orderedIds: props.orderedIds,
    selectedCategoryId: props.selectedCategoryId,
    canReorderArticles: props.canReorderArticles,
    onDropAction: props.onDropAction,
  });
  const reorderArticle = (id: string, delta: -1 | 1) => {
    const action = shiftArticleOrder(
      props.orderedIds,
      props.selectedCategoryId,
      id,
      delta,
    );
    if (action) props.onDropAction(action);
  };
  const reorderSiblings = (parentId: string | null, categoryIds: string[]) =>
    props.onDropAction({ kind: "reorderCategories", parentId, categoryIds });
  const moveToRoot = (categoryId: string) =>
    props.onDropAction({
      kind: "reparentCategory",
      categoryId,
      parentId: null,
    });
  const isSubTab = props.activeTab !== "articles";

  return (
    <DndContext
      sensors={dnd.sensors}
      collisionDetection={closestCenter}
      onDragStart={dnd.onDragStart}
      onDragCancel={dnd.onDragCancel}
      onDragEnd={dnd.onDragEnd}
    >
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <CategorySidebar
          categories={props.categories}
          deletedCategories={props.deletedCategories}
          selectedCategoryId={props.selectedCategoryId}
          showTrash={props.isTrash}
          activeTab={props.activeTab}
          canManage={props.canManage}
          restoringCategoryId={props.restoringCategoryId}
          onSelectAll={props.onSelectAll}
          onSelectCategory={props.onSelectCategory}
          onSelectTrash={props.onSelectTrash}
          onSelectTab={props.onSelectTab}
          onCreateCategory={props.onCreateCategory}
          onEditCategory={props.onEditCategory}
          onDeleteCategory={props.onDeleteCategory}
          onRestoreCategory={props.onRestoreCategory}
          onReorderSiblings={reorderSiblings}
          onMoveToRoot={moveToRoot}
        />
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          {props.activeTab !== "articles" ? (
            <HelpCenterSecondaryPanel
              onDraft={props.onDraft}
              workspaceId={props.workspaceId}
              activeTab={props.activeTab}
              articles={props.articles}
              categories={props.categories}
              canManage={props.canManage}
            />
          ) : (
            <TeamStateView
              loading={props.loading}
              problem={props.problem}
              onRetry={props.onRetry}
            >
              <ArticleListPanel
                groups={props.groups}
                isTrash={props.isTrash}
                activeId={props.activeId}
                selectedIds={props.selectedIds}
                canCreate={props.canCreate}
                canUpdate={props.canUpdate}
                reorderable={props.canReorderArticles}
                hasNextPage={props.hasNextPage}
                isFetchingNextPage={props.isFetchingNextPage}
                actionProblem={props.actionProblem}
                articleHref={props.articleHref}
                onToggleSelect={props.onToggleSelect}
                onPeek={props.onPeek}
                onOpen={props.onOpenArticle}
                onReorderArticle={reorderArticle}
                onCreateArticle={props.onCreateArticle}
                onLoadMore={props.onLoadMore}
              />
            </TeamStateView>
          )}
          {!isSubTab ? (
            <BulkArticleBar
              count={props.selectedIds.size}
              isTrash={props.isTrash}
              busy={props.bulkBusy}
              canUpdate={props.canUpdate}
              canDelete={props.canDelete}
              categories={props.categories}
              onPublish={props.onBulkPublish}
              onUnpublish={props.onBulkUnpublish}
              onMove={props.onBulkMove}
              onDelete={props.onBulkDelete}
              onRestore={props.onBulkRestore}
              onClear={props.onClearSelection}
            />
          ) : null}
        </div>
      </div>
      <DragOverlay>
        {dnd.dragLabel ? (
          <div className="rounded-md border border-border bg-popover px-3 py-1.5 text-sm font-medium shadow-md">
            {dnd.dragLabel}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
