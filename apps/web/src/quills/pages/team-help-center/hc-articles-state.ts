import { useTranslation } from "react-i18next";
import { useCreateHelpCenterArticle } from "../../hooks/team/use-create-help-center-article";
import { useCreateHelpCenterCategory } from "../../hooks/team/use-create-help-center-category";
import { useDeleteHelpCenterArticle } from "../../hooks/team/use-delete-help-center-article";
import { useDeleteHelpCenterCategory } from "../../hooks/team/use-delete-help-center-category";
import { useGetHelpCenterArticle } from "../../hooks/team/use-get-help-center-article";
import { useListHelpCenterArticles } from "../../hooks/team/use-list-help-center-articles";
import { useListHelpCenterCategories } from "../../hooks/team/use-list-help-center-categories";
import { useReorderHelpCenterCategories } from "../../hooks/team/use-reorder-help-center-categories";
import { useRestoreHelpCenterArticle } from "../../hooks/team/use-restore-help-center-article";
import { useRestoreHelpCenterCategory } from "../../hooks/team/use-restore-help-center-category";
import { useUpdateHelpCenterArticle } from "../../hooks/team/use-update-help-center-article";
import { useUpdateHelpCenterCategory } from "../../hooks/team/use-update-help-center-category";
import { useTeamRuntime } from "../../team/runtime";
import { toast, useDebouncedValue } from "../../ui/upstream";
import {
  reorderedSiblingIds,
  type HelpCenterCategoryItem,
} from "./hc-category-tree";
import type { ArticleEditorPayload } from "./parts/hc-article-editor";
import type { ArticleStatusFilter } from "./parts/hc-article-list";

export function useHcArticlesQueries(input: {
  workspaceId: string;
  selectedCat: string | null;
  status: ArticleStatusFilter;
  search: string;
  catTrash: boolean;
  artTrash: boolean;
  editorArticleId: string | null;
}) {
  const { viewer } = useTeamRuntime();
  const debouncedSearch = useDebouncedValue(input.search.trim(), 250);
  const categories = useListHelpCenterCategories(
    {
      param: { workspaceId: input.workspaceId },
      query: { deleted: input.catTrash ? "true" : "false", limit: "100" },
    },
    viewer,
  );
  const articles = useListHelpCenterArticles(
    {
      param: { workspaceId: input.workspaceId },
      query: {
        categoryId: input.selectedCat ?? undefined,
        status: input.status,
        search: debouncedSearch || undefined,
        deleted: input.artTrash ? ("true" as const) : ("false" as const),
        limit: "50",
      },
    },
    viewer,
  );
  const fullArticle = useGetHelpCenterArticle(
    {
      param: {
        workspaceId: input.workspaceId,
        articleId: input.editorArticleId ?? "",
      },
    },
    viewer,
  );
  return {
    catList: categories.data?.categories ?? [],
    articles,
    editingArticle: input.editorArticleId ? (fullArticle.data ?? null) : null,
  };
}

export interface CategorySaveInput {
  name: string;
  slug?: string;
  description: string | null;
  parentId: string | null;
  isPublic: boolean;
}

function useHcCategoryActions(workspaceId: string) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const createCat = useCreateHelpCenterCategory(viewer);
  const updateCat = useUpdateHelpCenterCategory(viewer);
  const deleteCat = useDeleteHelpCenterCategory(viewer);
  const restoreCat = useRestoreHelpCenterCategory(viewer);
  const reorderCats = useReorderHelpCenterCategories(viewer);
  const onFail = () => toast.error(t("content-admin.common.actionFailed"));

  const saveCategory = async (
    editingId: string | null,
    values: CategorySaveInput,
  ) => {
    if (editingId) {
      await updateCat.mutateAsync({
        param: { workspaceId, categoryId: editingId },
        json: values,
      });
    } else {
      await createCat.mutateAsync({ param: { workspaceId }, json: values });
    }
    toast.success(t("content-admin.hc.categories.saved"));
  };

  const moveCategory = (
    categories: HelpCenterCategoryItem[],
    categoryId: string,
    direction: -1 | 1,
  ) => {
    const next = reorderedSiblingIds(categories, categoryId, direction);
    if (next)
      void reorderCats
        .mutateAsync({ param: { workspaceId }, json: next })
        .catch(onFail);
  };

  return {
    categoryBusy: createCat.isPending || updateCat.isPending,
    saveCategory,
    moveCategory,
    deleteCategory: (categoryId: string) =>
      void deleteCat
        .mutateAsync({ param: { workspaceId, categoryId } })
        .catch(onFail),
    restoreCategory: (categoryId: string) =>
      void restoreCat
        .mutateAsync({ param: { workspaceId, categoryId } })
        .catch(onFail),
  };
}

export function useHcArticleActions(workspaceId: string) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const catActions = useHcCategoryActions(workspaceId);
  const createArt = useCreateHelpCenterArticle(viewer);
  const updateArt = useUpdateHelpCenterArticle(viewer);
  const deleteArt = useDeleteHelpCenterArticle(viewer);
  const restoreArt = useRestoreHelpCenterArticle(viewer);
  const onFail = () => toast.error(t("content-admin.common.actionFailed"));

  const saveArticle = async (
    articleId: string | null,
    payload: ArticleEditorPayload,
  ) => {
    const { published, ...fields } = payload;
    if (articleId) {
      await updateArt.mutateAsync({
        param: { workspaceId, articleId },
        json: { ...fields, ...(published !== undefined && { published }) },
      });
    } else {
      const created = await createArt.mutateAsync({
        param: { workspaceId },
        json: fields,
      });
      if (published) {
        await updateArt.mutateAsync({
          param: { workspaceId, articleId: created.id },
          json: { published: true },
        });
      }
    }
    toast.success(t("content-admin.hc.editor.saved"));
  };

  return {
    ...catActions,
    articleBusy: createArt.isPending || updateArt.isPending,
    saveArticle,
    deleteArticle: (articleId: string) =>
      void deleteArt
        .mutateAsync({ param: { workspaceId, articleId } })
        .catch(onFail),
    restoreArticle: (articleId: string) =>
      void restoreArt
        .mutateAsync({ param: { workspaceId, articleId } })
        .catch(onFail),
  };
}
