import { categorySubtreeIds } from "../../core/help-center-tree";
import type { HelpCenterTab } from "./help-center-search";
import type { HelpCenterDialogsProps } from "./parts/help-center-dialogs";
import type { HelpCenterHeaderProps } from "./parts/help-center-header";
import type { HelpCenterWorkspaceProps } from "./parts/help-center-workspace";
import type { useHelpCenterState } from "./use-help-center-state";

type State = ReturnType<typeof useHelpCenterState>;

interface NavCallbacks {
  selectAll: () => void;
  selectCategory: (categoryId: string) => void;
  selectTrash: () => void;
  selectTab: (tab: Exclude<HelpCenterTab, "articles">) => void;
}

export function buildHelpCenterNav(s: State): NavCallbacks {
  return {
    selectAll: () =>
      s.patchSearch({
        categoryId: undefined,
        deleted: undefined,
        tab: undefined,
      }),
    selectCategory: (categoryId: string) =>
      s.patchSearch({ categoryId, deleted: undefined, tab: undefined }),
    selectTrash: () =>
      s.patchSearch({ categoryId: undefined, deleted: "true", tab: undefined }),
    selectTab: (tab) =>
      s.patchSearch({
        categoryId: undefined,
        deleted: undefined,
        status: undefined,
        q: undefined,
        tab,
      }),
  };
}

export function buildHeaderProps(
  s: State,
  publicHomeUrl: string,
): HelpCenterHeaderProps {
  return {
    title: s.title,
    isTrash: s.isTrash,
    isRedirects: s.isSubTab,
    status: s.status,
    authorId: s.authorId,
    authors: s.authors,
    queryText: s.queryText,
    display: s.display,
    canManualOrder: Boolean(s.search.categoryId),
    views: s.views,
    publicHomeUrl,
    canCreate: s.team.permissions.create,
    onStatusChange: (next) => s.patchSearch({ status: next }),
    onAuthorChange: s.setAuthorId,
    onQueryChange: (next) => {
      s.setQueryText(next);
      s.patchSearch({ q: next.trim() || undefined });
    },
    onDisplayChange: s.setDisplay,
    onApplyView: (view) => {
      s.setDisplay({ groupBy: view.groupBy, orderBy: view.orderBy });
      s.setAuthorId(view.authorId ?? "");
      s.patchSearch({
        categoryId: view.categoryId,
        status: view.status,
        deleted: undefined,
        tab: undefined,
      });
    },
    onOpenSaveView: () => s.setSavingView(true),
    onRemoveView: s.removeView,
    onNewArticle: s.newArticle,
  };
}

function buildWorkspaceCallbacks(s: State, nav: NavCallbacks) {
  const ids = [...s.selection.selected];
  return {
    onRetry: () => {
      void s.categories.refetch();
      void s.articles.refetch();
    },
    onSelectAll: nav.selectAll,
    onSelectCategory: nav.selectCategory,
    onSelectTrash: nav.selectTrash,
    onSelectTab: nav.selectTab,
    onCreateCategory: (parentId: string | null) =>
      s.setCategoryModal({ open: true, category: null, parentId }),
    onEditCategory: (category: State["liveCategories"][number]) =>
      s.setCategoryModal({ open: true, category, parentId: category.parentId }),
    onDeleteCategory: s.setDeletingCategory,
    onRestoreCategory: s.actions.handleRestoreCategory,
    onDropAction: s.actions.runDropAction,
    onToggleSelect: s.selection.toggle,
    onClearSelection: s.selection.clear,
    onPeek: s.setPeekId,
    onOpenArticle: s.openArticle,
    onCreateArticle: s.newArticle,
    onDraft: s.draftFromSearch,
    onLoadMore: () => void s.articles.fetchNextPage(),
    onBulkPublish: () => s.actions.bulkPublish(ids, s.selection.clear),
    onBulkUnpublish: () => s.actions.bulkUnpublish(ids, s.selection.clear),
    onBulkMove: (catId: string) =>
      s.actions.bulkMove(ids, catId, s.selection.clear),
    onBulkDelete: () => s.actions.bulkDelete(ids, s.selection.clear),
    onBulkRestore: () => s.actions.bulkRestore(ids, s.selection.clear),
  };
}

export function buildWorkspaceProps(
  workspaceId: string,
  s: State,
  nav: NavCallbacks,
): HelpCenterWorkspaceProps {
  return {
    workspaceId,
    categories: s.liveCategories,
    deletedCategories: s.deletedCategories.data?.categories ?? [],
    articles: s.allArticles,
    groups: s.groups,
    orderedIds: s.orderedIds,
    selectedCategoryId: s.search.categoryId,
    isTrash: s.isTrash,
    activeTab: s.activeTab,
    loading: s.categories.isLoading || s.articles.isLoading,
    problem: s.categories.error ?? s.articles.error ?? null,
    actionProblem: s.actions.actionProblem,
    activeId: s.activeId,
    selectedIds: s.selection.selected,
    canCreate: s.team.permissions.create,
    canUpdate: s.team.permissions.update,
    canDelete: s.team.permissions.delete,
    canManage: s.team.permissions.manageSettings,
    canReorderArticles: s.canReorderArticles,
    hasNextPage: Boolean(s.articles.hasNextPage),
    isFetchingNextPage: s.articles.isFetchingNextPage,
    bulkBusy: s.actions.bulkBusy,
    restoringCategoryId: s.actions.restoringCategoryId,
    articleHref: s.articleHref,
    ...buildWorkspaceCallbacks(s, nav),
  };
}

export function buildDialogsProps(
  workspaceId: string,
  s: State,
  nav: NavCallbacks,
): HelpCenterDialogsProps {
  return {
    workspaceId,
    articles: s.isTrash ? [] : s.allArticles,
    categories: s.liveCategories,
    defaultLocale: s.settings.data?.locales.default ?? "en",
    additionalLocales: s.settings.data?.locales.additional ?? [],
    domains: s.domains.data?.domains ?? [],
    peekId: s.peekId,
    categoryModal: s.categoryModal,
    deletingCategory: s.deletingCategory,
    deletingPending: s.actions.deletingCategory,
    savingView: s.savingView,
    canCreate: s.team.permissions.create,
    canUpdate: s.team.permissions.update,
    canManage: s.team.permissions.manageSettings,
    onClosePeek: () => s.setPeekId(null),
    onOpenArticle: s.openArticle,
    onTogglePublish: s.actions.togglePublish,
    onCategoryOpenChange: (open) =>
      s.setCategoryModal((cur) => ({ ...cur, open })),
    onSaveCategory: s.actions.saveCategory,
    onCloseDeleteCategory: () => s.setDeletingCategory(null),
    onConfirmDeleteCategory: async (category) => {
      const deleted = await s.actions.confirmDeleteCategory(category);
      s.setDeletingCategory(null);
      if (
        deleted &&
        s.search.categoryId &&
        categorySubtreeIds(s.liveCategories, category.id).has(
          s.search.categoryId,
        )
      ) {
        s.patchSearch({ categoryId: undefined });
      }
    },
    onSavingViewChange: s.setSavingView,
    onSaveView: s.handleSaveView,
    onNewArticle: s.newArticle,
    onNewCategory: () =>
      s.setCategoryModal({ open: true, category: null, parentId: null }),
    onSelectCategory: nav.selectCategory,
    onSelectTrash: nav.selectTrash,
    onSelectRedirects: () => nav.selectTab("redirects"),
  };
}
