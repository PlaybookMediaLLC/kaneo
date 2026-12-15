import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterCategoriesResponse } from "../../api/team/list-help-center-categories";
import type { PortalProblem } from "../../core/types";
import { useCreateHelpCenterCategory } from "../../hooks/team/use-create-help-center-category";
import { useDeleteHelpCenterArticle } from "../../hooks/team/use-delete-help-center-article";
import { useDeleteHelpCenterCategory } from "../../hooks/team/use-delete-help-center-category";
import { useReorderHelpCenterArticles } from "../../hooks/team/use-reorder-help-center-articles";
import { useReorderHelpCenterCategories } from "../../hooks/team/use-reorder-help-center-categories";
import { useRestoreHelpCenterArticle } from "../../hooks/team/use-restore-help-center-article";
import { useRestoreHelpCenterCategory } from "../../hooks/team/use-restore-help-center-category";
import { useUpdateHelpCenterArticle } from "../../hooks/team/use-update-help-center-article";
import { useUpdateHelpCenterCategory } from "../../hooks/team/use-update-help-center-category";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import type { HelpCenterDropAction } from "./category-dnd";
import type { CategoryFormValues } from "./parts/category-form";

type Category = ListHelpCenterCategoriesResponse["categories"][number];
type SetProblem = (problem: PortalProblem | null) => void;

function toCategoryPayload(values: CategoryFormValues) {
  return {
    name: values.name,
    slug: values.slug || undefined,
    description: values.description || null,
    icon: values.icon || null,
    isPublic: values.isPublic,
    parentId: values.parentId,
  };
}

function useSaveCategoryAction(
  workspaceId: string,
  update: ReturnType<typeof useUpdateHelpCenterCategory>,
  setProblem: SetProblem,
) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const create = useCreateHelpCenterCategory(viewer);

  return async (
    values: CategoryFormValues,
    editingId: string | null,
  ): Promise<PortalProblem | void> => {
    setProblem(null);
    const json = toCategoryPayload(values);
    try {
      if (editingId) {
        await update.mutateAsync({
          param: { workspaceId, categoryId: editingId },
          json,
        });
        toast.success(t("team-help-center.categorySaved"));
      } else {
        await create.mutateAsync({ param: { workspaceId }, json });
        toast.success(t("team-help-center.categoryCreated"));
      }
    } catch (error) {
      return error as PortalProblem;
    }
  };
}

function useCategoryActions(workspaceId: string, setProblem: SetProblem) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const [restoringCategoryId, setRestoringCategoryId] = useState<string | null>(
    null,
  );
  const update = useUpdateHelpCenterCategory(viewer);
  const remove = useDeleteHelpCenterCategory(viewer);
  const restore = useRestoreHelpCenterCategory(viewer);
  const saveCategory = useSaveCategoryAction(workspaceId, update, setProblem);

  const confirmDeleteCategory = async (
    category: Category,
  ): Promise<boolean> => {
    setProblem(null);
    try {
      await remove.mutateAsync({
        param: { workspaceId, categoryId: category.id },
      });
      toast.success(
        t("team-help-center.categoryDeleted", { name: category.name }),
      );
      return true;
    } catch (error) {
      setProblem(error as PortalProblem);
      return false;
    }
  };

  const handleRestoreCategory = (category: Category) => {
    setProblem(null);
    setRestoringCategoryId(category.id);
    void restore
      .mutateAsync({ param: { workspaceId, categoryId: category.id } })
      .then(
        () =>
          toast.success(
            t("team-help-center.categoryRestored", { name: category.name }),
          ),
        (error: PortalProblem) => setProblem(error),
      )
      .finally(() => setRestoringCategoryId(null));
  };

  return {
    updateCategory: update,
    deletingCategory: remove.isPending,
    restoringCategoryId,
    saveCategory,
    confirmDeleteCategory,
    handleRestoreCategory,
  };
}

function useDropAction(
  workspaceId: string,
  updateCategory: ReturnType<typeof useUpdateHelpCenterCategory>,
  updateArticle: ReturnType<typeof useUpdateHelpCenterArticle>,
  setProblem: SetProblem,
) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const reorderCategories = useReorderHelpCenterCategories(viewer);
  const reorderArticles = useReorderHelpCenterArticles(viewer);

  return (action: HelpCenterDropAction) => {
    setProblem(null);
    const onError = (error: PortalProblem) => setProblem(error);
    if (action.kind === "reorderCategories") {
      void reorderCategories
        .mutateAsync({
          param: { workspaceId },
          json: { parentId: action.parentId, categoryIds: action.categoryIds },
        })
        .catch(onError);
      return;
    }
    if (action.kind === "reparentCategory") {
      void updateCategory
        .mutateAsync({
          param: { workspaceId, categoryId: action.categoryId },
          json: { parentId: action.parentId },
        })
        .catch(onError);
      return;
    }
    if (action.kind === "moveArticle") {
      void updateArticle
        .mutateAsync({
          param: { workspaceId, articleId: action.articleId },
          json: { categoryId: action.categoryId },
        })
        .then(() => toast.success(t("team-help-center.articleMoved")), onError);
      return;
    }
    void reorderArticles
      .mutateAsync({
        param: { workspaceId, categoryId: action.categoryId },
        json: { articleIds: action.articleIds },
      })
      .catch(onError);
  };
}

async function runSequentialBulk(
  ids: readonly string[],
  work: (id: string) => Promise<unknown>,
) {
  let succeeded = 0;
  let firstProblem: PortalProblem | null = null;
  for (const id of ids) {
    try {
      await work(id);
      succeeded += 1;
    } catch (error) {
      firstProblem ??= error as PortalProblem;
    }
  }
  return { succeeded, firstProblem };
}

type BulkRunner = (
  ids: readonly string[],
  work: (id: string) => Promise<unknown>,
  doneKey: string,
  onDone: () => void,
) => void;

function buildBulkHandlers(input: {
  workspaceId: string;
  run: BulkRunner;
  updateArticle: ReturnType<typeof useUpdateHelpCenterArticle>;
  deleteArticle: ReturnType<typeof useDeleteHelpCenterArticle>;
  restoreArticle: ReturnType<typeof useRestoreHelpCenterArticle>;
}) {
  const { workspaceId, run, updateArticle, deleteArticle, restoreArticle } =
    input;
  const patch = (
    articleId: string,
    json: Parameters<typeof updateArticle.mutateAsync>[0]["json"],
  ) => updateArticle.mutateAsync({ param: { workspaceId, articleId }, json });

  return {
    bulkPublish: (ids: readonly string[], onDone: () => void) =>
      run(
        ids,
        (id) => patch(id, { published: true }),
        "team-help-center.bulk.published",
        onDone,
      ),
    bulkUnpublish: (ids: readonly string[], onDone: () => void) =>
      run(
        ids,
        (id) => patch(id, { published: false }),
        "team-help-center.bulk.unpublished",
        onDone,
      ),
    bulkMove: (
      ids: readonly string[],
      categoryId: string,
      onDone: () => void,
    ) =>
      run(
        ids,
        (id) => patch(id, { categoryId }),
        "team-help-center.bulk.moved",
        onDone,
      ),
    bulkDelete: (ids: readonly string[], onDone: () => void) =>
      run(
        ids,
        (articleId) =>
          deleteArticle.mutateAsync({ param: { workspaceId, articleId } }),
        "team-help-center.bulk.deleted",
        onDone,
      ),
    bulkRestore: (ids: readonly string[], onDone: () => void) =>
      run(
        ids,
        (articleId) =>
          restoreArticle.mutateAsync({ param: { workspaceId, articleId } }),
        "team-help-center.bulk.restored",
        onDone,
      ),
  };
}

function useBulkArticleActions(
  workspaceId: string,
  updateArticle: ReturnType<typeof useUpdateHelpCenterArticle>,
  setProblem: SetProblem,
) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const [bulkBusy, setBulkBusy] = useState(false);
  const deleteArticle = useDeleteHelpCenterArticle(viewer);
  const restoreArticle = useRestoreHelpCenterArticle(viewer);

  const run: BulkRunner = (ids, work, doneKey, onDone) => {
    setProblem(null);
    setBulkBusy(true);
    void runSequentialBulk(ids, work).then(({ succeeded, firstProblem }) => {
      setBulkBusy(false);
      if (succeeded > 0) toast.success(t(doneKey, { count: succeeded }));
      if (firstProblem) setProblem(firstProblem);
      else onDone();
    });
  };

  return {
    bulkBusy,
    ...buildBulkHandlers({
      workspaceId,
      run,
      updateArticle,
      deleteArticle,
      restoreArticle,
    }),
  };
}

/** Composes all Help Center list-page mutations (categories, articles, reorder, and bulk actions). */
export function useHelpCenterActions(workspaceId: string) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const [actionProblem, setActionProblem] = useState<PortalProblem | null>(
    null,
  );
  useEffect(() => {
    void workspaceId;
    setActionProblem(null);
  }, [workspaceId]);
  const updateArticle = useUpdateHelpCenterArticle(viewer);
  const category = useCategoryActions(workspaceId, setActionProblem);
  const runDropAction = useDropAction(
    workspaceId,
    category.updateCategory,
    updateArticle,
    setActionProblem,
  );
  const bulk = useBulkArticleActions(
    workspaceId,
    updateArticle,
    setActionProblem,
  );

  const togglePublish = (articleId: string, published: boolean) => {
    setActionProblem(null);
    void updateArticle
      .mutateAsync({ param: { workspaceId, articleId }, json: { published } })
      .then(
        () =>
          toast.success(
            t(
              published
                ? "team-help-center.articlePublished"
                : "team-help-center.articleUnpublished",
            ),
          ),
        (error: PortalProblem) => setActionProblem(error),
      );
  };

  return {
    actionProblem,
    deletingCategory: category.deletingCategory,
    restoringCategoryId: category.restoringCategoryId,
    saveCategory: category.saveCategory,
    confirmDeleteCategory: category.confirmDeleteCategory,
    handleRestoreCategory: category.handleRestoreCategory,
    runDropAction,
    togglePublish,
    ...bulk,
  };
}
