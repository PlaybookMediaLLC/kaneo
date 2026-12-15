import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import {
  buildCategoryTree,
  canPlaceCategory,
  flattenCategoryTree,
} from "../../../core/help-center-tree";
import type { PortalProblem } from "../../../core/types";
import { PortalDialogContent } from "../../../ui/portal-dialog-content";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogTitle,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
} from "../../../ui/upstream";
import { CategoryForm, type CategoryFormValues } from "./category-form";
import { CategoryTranslations } from "./category-translations";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

export interface CategoryDialogProps {
  workspaceId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Category being edited, or null when creating a new category. */
  category: Category | null;
  /** Optional default parent when creating a subcategory. */
  initialParentId?: string | null;
  categories: readonly Category[];
  additionalLocales: readonly string[];
  canManage: boolean;
  onSave: (
    values: CategoryFormValues,
    editingId: string | null,
  ) => Promise<PortalProblem | void>;
}

/** Modal dialog for creating or editing a Help Center category and its translations. */
export function CategoryDialog({
  workspaceId,
  open,
  onOpenChange,
  category,
  initialParentId = null,
  categories,
  additionalLocales,
  canManage,
  onSave,
}: CategoryDialogProps) {
  const { t } = useTranslation("quills");
  const [tab, setTab] = useState("details");
  useEffect(() => {
    if (open) setTab("details");
  }, [open, category?.id]);
  const tree = flattenCategoryTree(buildCategoryTree(categories));
  const parentOptions = tree
    .filter((entry) =>
      canPlaceCategory(categories, category?.id ?? null, entry.category.id),
    )
    .map((entry) => ({
      id: entry.category.id,
      label: `${"— ".repeat(entry.depth)}${entry.category.name}`,
    }));

  const formElement = (
    <CategoryForm
      key={
        category
          ? `${category.id}:${category.updatedAt}`
          : `new:${initialParentId ?? "root"}`
      }
      defaultValues={
        category
          ? {
              name: category.name,
              slug: category.slug,
              description: category.description ?? "",
              icon: category.icon ?? "",
              isPublic: category.isPublic,
              parentId: category.parentId,
            }
          : { parentId: initialParentId, isPublic: true }
      }
      parentOptions={parentOptions}
      submitKey={
        category
          ? "team-help-center.categoryForm.update"
          : "team-help-center.categoryForm.save"
      }
      onSubmit={async (values) => {
        const result = await onSave(values, category?.id ?? null);
        if (!result) onOpenChange(false);
        return result;
      }}
    />
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <PortalDialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {t(
              category
                ? "team-help-center.categoryDialog.editTitle"
                : "team-help-center.categoryDialog.createTitle",
            )}
          </DialogTitle>
          <DialogDescription>
            {t("team-help-center.categoryDialog.description")}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          {category ? (
            <Tabs value={tab} onValueChange={(next) => setTab(String(next))}>
              <TabsList className="mb-4">
                <TabsTab value="details">
                  {t("team-help-center.categoryDialog.detailsTab")}
                </TabsTab>
                <TabsTab value="translations">
                  {t("team-help-center.categoryDialog.translationsTab")}
                </TabsTab>
              </TabsList>
              <TabsPanel value="details">{formElement}</TabsPanel>
              <TabsPanel value="translations">
                <CategoryTranslations
                  workspaceId={workspaceId}
                  categoryId={category.id}
                  additionalLocales={additionalLocales}
                  canManage={canManage}
                />
              </TabsPanel>
            </Tabs>
          ) : (
            formElement
          )}
        </DialogPanel>
      </PortalDialogContent>
    </Dialog>
  );
}
