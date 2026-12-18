import { RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import { Button } from "../../../ui/upstream";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

export interface DeletedCategoriesListProps {
  categories: readonly Category[];
  canManage: boolean;
  restoringCategoryId?: string | null;
  onRestore: (category: Category) => void;
}

/** Trash-mode list of soft-deleted categories with restore buttons for admins. */
export function DeletedCategoriesList({
  categories,
  canManage,
  restoringCategoryId,
  onRestore,
}: DeletedCategoriesListProps) {
  const { t } = useTranslation("quills");
  if (!categories.length) return null;

  return (
    <div className="grid gap-1.5 border-t border-border pt-3">
      <h2 className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {t("team-help-center.categoryTree.deletedCategories")}
      </h2>
      {categories.map((category) => (
        <div
          key={category.id}
          className="flex items-center justify-between gap-2 rounded-md px-2 py-1 text-sm"
        >
          <span className="min-w-0 flex-1 truncate text-muted-foreground">
            {category.name}
          </span>
          {canManage ? (
            <Button
              size="xs"
              variant="outline"
              aria-label={t("team-help-center.categoryTree.restoreCategory", {
                name: category.name,
              })}
              loading={restoringCategoryId === category.id}
              onClick={() => onRestore(category)}
            >
              <RotateCcw aria-hidden="true" />
              {t("team-help-center.restore")}
            </Button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
