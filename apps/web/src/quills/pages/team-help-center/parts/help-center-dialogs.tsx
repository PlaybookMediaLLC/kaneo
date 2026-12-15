import { useTranslation } from "react-i18next";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import type { HelpCenterDomainEntry } from "../../../core/help-center-url";
import type { PortalProblem } from "../../../core/types";
import { NameDialog } from "../../../ui/name-dialog";
import type { ListedArticle } from "../help-center-search";
import { ArticlePeekSheet } from "./article-peek-sheet";
import { CategoryDialog } from "./category-dialog";
import type { CategoryFormValues } from "./category-form";
import { DeleteCategoryDialog } from "./delete-category-dialog";
import { HelpCenterCommandPalette } from "./help-center-command-palette";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

export interface HelpCenterDialogsProps {
  workspaceId: string;
  articles: readonly ListedArticle[];
  categories: readonly Category[];
  defaultLocale: string;
  additionalLocales: readonly string[];
  domains: readonly HelpCenterDomainEntry[];
  peekId: string | null;
  categoryModal: {
    open: boolean;
    category: Category | null;
    parentId: string | null;
  };
  deletingCategory: Category | null;
  deletingPending: boolean;
  savingView: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canManage: boolean;
  onClosePeek: () => void;
  onOpenArticle: (id: string) => void;
  onTogglePublish: (id: string, published: boolean) => void;
  onCategoryOpenChange: (open: boolean) => void;
  onSaveCategory: (
    values: CategoryFormValues,
    editingId: string | null,
  ) => Promise<PortalProblem | void>;
  onCloseDeleteCategory: () => void;
  onConfirmDeleteCategory: (category: Category) => Promise<void>;
  onSavingViewChange: (open: boolean) => void;
  onSaveView: (name: string) => void;
  onNewArticle: () => void;
  onNewCategory: () => void;
  onSelectCategory: (id: string) => void;
  onSelectTrash: () => void;
  onSelectRedirects: () => void;
}

/** Composes Peek sheet, Category modal, Delete confirmation, Save View modal, and Cmd+K palette. */
export function HelpCenterDialogs(props: HelpCenterDialogsProps) {
  const { t } = useTranslation("quills");
  return (
    <>
      <ArticlePeekSheet
        workspaceId={props.workspaceId}
        articleId={props.peekId}
        defaultLocale={props.defaultLocale}
        domains={props.domains}
        canUpdate={props.canUpdate}
        onClose={props.onClosePeek}
        onOpenEditor={props.onOpenArticle}
        onTogglePublish={props.onTogglePublish}
      />
      <CategoryDialog
        workspaceId={props.workspaceId}
        open={props.categoryModal.open}
        onOpenChange={props.onCategoryOpenChange}
        category={props.categoryModal.category}
        initialParentId={props.categoryModal.parentId}
        categories={props.categories}
        additionalLocales={props.additionalLocales}
        canManage={props.canManage}
        onSave={props.onSaveCategory}
      />
      <DeleteCategoryDialog
        category={props.deletingCategory}
        categories={props.categories}
        pending={props.deletingPending}
        onClose={props.onCloseDeleteCategory}
        onConfirm={props.onConfirmDeleteCategory}
      />
      <NameDialog
        open={props.savingView}
        onOpenChange={props.onSavingViewChange}
        title={t("team-help-center.views.saveTitle")}
        description={t("team-help-center.views.saveDescription")}
        label={t("team-help-center.views.nameLabel")}
        maxLength={60}
        submitKey="team-help-center.views.saveSubmit"
        onSubmit={async (name) => {
          props.onSaveView(name);
        }}
      />
      <HelpCenterCommandPalette
        articles={props.articles}
        categories={props.categories}
        canCreate={props.canCreate}
        canManage={props.canManage}
        onNewArticle={props.onNewArticle}
        onNewCategory={props.onNewCategory}
        onOpenArticle={props.onOpenArticle}
        onSelectCategory={props.onSelectCategory}
        onSelectTrash={props.onSelectTrash}
        onSelectRedirects={props.onSelectRedirects}
      />
    </>
  );
}
