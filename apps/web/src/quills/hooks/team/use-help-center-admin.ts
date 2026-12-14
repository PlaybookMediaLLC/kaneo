import { useTeamRuntime } from "../../team/runtime";
import { useCreateHelpCenterArticle } from "./use-create-help-center-article";
import { useCreateHelpCenterCategory } from "./use-create-help-center-category";
import { useCreateHelpCenterRedirectRule } from "./use-create-help-center-redirect-rule";
import { useCreateHelpCenterSearchSynonym } from "./use-create-help-center-search-synonym";
import { useDeleteHelpCenterArticle } from "./use-delete-help-center-article";
import { useDeleteHelpCenterArticleTranslation } from "./use-delete-help-center-article-translation";
import { useDeleteHelpCenterCategory } from "./use-delete-help-center-category";
import { useDeleteHelpCenterRedirectRule } from "./use-delete-help-center-redirect-rule";
import { useDeleteHelpCenterSearchSynonym } from "./use-delete-help-center-search-synonym";
import { useFlagHelpCenterArticleStale } from "./use-flag-help-center-article-stale";
import { useGetHelpCenterSettings } from "./use-get-help-center-settings";
import { useListHelpCenterCategories } from "./use-list-help-center-categories";
import { useMarkHelpCenterArticleReviewed } from "./use-mark-help-center-article-reviewed";
import { useReorderHelpCenterCategories } from "./use-reorder-help-center-categories";
import { useRequestArticleTranslation } from "./use-request-article-translation";
import { useRestoreHelpCenterArticle } from "./use-restore-help-center-article";
import { useRestoreHelpCenterCategory } from "./use-restore-help-center-category";
import { useSaveHelpCenterArticleTranslation } from "./use-save-help-center-article-translation";
import { useSetHelpCenterArticleTranslationStatus } from "./use-set-help-center-article-translation-status";
import { useUpdateHelpCenterArticle } from "./use-update-help-center-article";
import { useUpdateHelpCenterCategory } from "./use-update-help-center-category";
import { useUpdateHelpCenterSettings } from "./use-update-help-center-settings";

export function useHelpCenterAdmin(workspaceId: string) {
  const { viewer, permissions } = useTeamRuntime();
  const categories = useListHelpCenterCategories(
    { param: { workspaceId }, query: { deleted: "false", limit: "100" } },
    viewer,
  );
  const settings = useGetHelpCenterSettings({ param: { workspaceId } }, viewer);

  return {
    viewer,
    permissions,
    categories,
    settings,
    createCategory: useCreateHelpCenterCategory(viewer),
    updateCategory: useUpdateHelpCenterCategory(viewer),
    deleteCategory: useDeleteHelpCenterCategory(viewer),
    restoreCategory: useRestoreHelpCenterCategory(viewer),
    reorderCategories: useReorderHelpCenterCategories(viewer),
    createArticle: useCreateHelpCenterArticle(viewer),
    updateArticle: useUpdateHelpCenterArticle(viewer),
    deleteArticle: useDeleteHelpCenterArticle(viewer),
    restoreArticle: useRestoreHelpCenterArticle(viewer),
    saveTranslation: useSaveHelpCenterArticleTranslation(viewer),
    setTranslationStatus: useSetHelpCenterArticleTranslationStatus(viewer),
    deleteTranslation: useDeleteHelpCenterArticleTranslation(viewer),
    autoTranslate: useRequestArticleTranslation(viewer),
    createSynonym: useCreateHelpCenterSearchSynonym(viewer),
    deleteSynonym: useDeleteHelpCenterSearchSynonym(viewer),
    markReviewed: useMarkHelpCenterArticleReviewed(viewer),
    flagStale: useFlagHelpCenterArticleStale(viewer),
    createRedirectRule: useCreateHelpCenterRedirectRule(viewer),
    deleteRedirectRule: useDeleteHelpCenterRedirectRule(viewer),
    updateSettings: useUpdateHelpCenterSettings(viewer),
  };
}
