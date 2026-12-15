import { useTranslation } from "react-i18next";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import { categorySubtreeIds } from "../../../core/help-center-tree";
import { ConfirmDialog } from "../../../ui/upstream";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

export interface DeleteCategoryDialogProps {
  category: Category | null;
  categories: readonly Category[];
  pending: boolean;
  onClose: () => void;
  onConfirm: (category: Category) => Promise<void>;
}

/** Confirms category soft-delete with exact descendant category and article counts. */
export function DeleteCategoryDialog({
  category,
  categories,
  pending,
  onClose,
  onConfirm,
}: DeleteCategoryDialogProps) {
  const { t } = useTranslation("quills");
  const descendants = category
    ? Math.max(0, categorySubtreeIds(categories, category.id).size - 1)
    : 0;
  const articles = category?.recursiveArticleCount ?? 0;

  return (
    <ConfirmDialog
      open={Boolean(category)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("team-help-center.deleteCategory.title", {
        name: category?.name ?? "",
      })}
      description={t("team-help-center.deleteCategory.description", {
        subcategories: descendants,
        articles,
      })}
      confirmLabel={t("team-help-center.deleteCategory.confirm")}
      destructive
      pending={pending}
      onConfirm={() => {
        if (category) return onConfirm(category);
      }}
    />
  );
}
