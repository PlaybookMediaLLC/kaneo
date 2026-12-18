import { Lock, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetHelpCenterArticleResponse } from "../../../api/team/get-help-center-article";
import type { ListHelpCenterArticleFeedbackReasonsResponse } from "../../../api/team/list-help-center-article-feedback-reasons";
import type { ListHelpCenterArticleTranslationsResponse } from "../../../api/team/list-help-center-article-translations";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import {
  buildCategoryTree,
  flattenCategoryTree,
  isCategoryPublicInTree,
} from "../../../core/help-center-tree";
import { PanelSection } from "../../../ui/inbox/panel-section";
import { PropertyRow } from "../../../ui/inbox/property-row";
import { PropertySelect } from "../../../ui/inbox/property-select";
import {
  Button,
  ConfirmDialog,
  Input,
  Label,
  Textarea,
} from "../../../ui/upstream";
import type { AiDraftMap } from "../ai-draft-tracker";
import { DESCRIPTION_MAX, SLUG_MAX, type ArticleDraft } from "../article-save";
import { ArticleSidebarMeta } from "./article-sidebar-meta";

type Category = ListHelpCenterCategoriesResponse["categories"][number];
type FeedbackReason =
  ListHelpCenterArticleFeedbackReasonsResponse["reasons"][number];

export interface ArticlePropertiesSidebarProps {
  article: GetHelpCenterArticleResponse | null;
  draft: ArticleDraft;
  categories: readonly Category[];
  translations: ListHelpCenterArticleTranslationsResponse | undefined;
  aiDrafts: AiDraftMap;
  feedbackReasons: readonly FeedbackReason[];
  publicUrl: string | null;
  slugError: string | null;
  canEdit: boolean;
  canDelete: boolean;
  deleting: boolean;
  onDraftChange: (patch: Partial<ArticleDraft>) => void;
  onStatusChange: (published: boolean) => void;
  onOpenLocale: (locale: string) => void;
  onDelete: () => Promise<void>;
}

function buildCategorySelectOptions(categories: readonly Category[]) {
  return flattenCategoryTree(buildCategoryTree(categories)).map((entry) => ({
    value: entry.category.id,
    label: `${"— ".repeat(entry.depth)}${entry.category.name}`,
    icon: entry.category.isPublic ? undefined : (
      <Lock aria-hidden="true" className="size-3 text-muted-foreground" />
    ),
  }));
}

function statusSelectOptions(
  t: ReturnType<typeof useTranslation<"quills">>["t"],
) {
  return [
    { value: "draft", label: t("team-help-center.status.draft") },
    { value: "published", label: t("team-help-center.status.published") },
  ];
}

/** Right properties sidebar for status, category, slug, description, locale chips, public link, feedback, and delete. */
export function ArticlePropertiesSidebar(props: ArticlePropertiesSidebarProps) {
  const { t } = useTranslation("quills");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const categoryOptions = buildCategorySelectOptions(props.categories);
  const categoryPublic =
    !props.draft.categoryId ||
    isCategoryPublicInTree(props.categories, props.draft.categoryId);
  const statusValue =
    props.article?.status === "published" ? "published" : "draft";
  const confirmArticleDelete = () =>
    props.onDelete().finally(() => setConfirmDelete(false));

  return (
    <aside
      aria-label={t("team-help-center.sidebar.label")}
      className="flex w-full shrink-0 flex-col gap-5 border-t border-border bg-muted/15 p-4 lg:w-80 lg:overflow-y-auto lg:border-s lg:border-t-0"
    >
      <PanelSection title={t("team-help-center.sidebar.properties")}>
        <PropertyRow label={t("team-help-center.sidebar.status")}>
          <PropertySelect
            label={t("team-help-center.sidebar.status")}
            ghost
            disabled={!props.canEdit || !props.article}
            value={statusValue}
            options={statusSelectOptions(t)}
            onChange={(next) => props.onStatusChange(next === "published")}
          />
        </PropertyRow>
        {!categoryPublic ? (
          <p className="rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
            {t("team-help-center.sidebar.privateCategoryNotice")}
          </p>
        ) : null}
        <PropertyRow label={t("team-help-center.sidebar.category")}>
          <PropertySelect
            label={t("team-help-center.sidebar.category")}
            ghost
            disabled={!props.canEdit || !categoryOptions.length}
            value={props.draft.categoryId}
            options={categoryOptions}
            onChange={(categoryId) => props.onDraftChange({ categoryId })}
          />
        </PropertyRow>
        <div className="grid gap-1.5">
          <Label
            htmlFor="hc-article-slug"
            className="text-xs font-medium text-muted-foreground"
          >
            {t("team-help-center.sidebar.slug")}
          </Label>
          <Input
            id="hc-article-slug"
            dir="ltr"
            maxLength={SLUG_MAX}
            readOnly={!props.canEdit}
            value={props.draft.slug}
            placeholder={t("team-help-center.sidebar.slugPlaceholder")}
            onChange={(e) => props.onDraftChange({ slug: e.target.value })}
          />
          {props.slugError ? (
            <p role="alert" className="text-xs text-destructive">
              {props.slugError}
            </p>
          ) : null}
        </div>
        <div className="grid gap-1.5">
          <Label
            htmlFor="hc-article-description"
            className="text-xs font-medium text-muted-foreground"
          >
            {t("team-help-center.sidebar.description")}
          </Label>
          <Textarea
            id="hc-article-description"
            rows={3}
            maxLength={DESCRIPTION_MAX}
            readOnly={!props.canEdit}
            value={props.draft.description}
            placeholder={t("team-help-center.sidebar.descriptionPlaceholder")}
            onChange={(e) =>
              props.onDraftChange({ description: e.target.value })
            }
          />
        </div>
      </PanelSection>
      <ArticleSidebarMeta
        article={props.article}
        translations={props.translations}
        aiDrafts={props.aiDrafts}
        feedbackReasons={props.feedbackReasons}
        publicUrl={props.publicUrl}
        onOpenLocale={props.onOpenLocale}
      />
      {props.article && props.canDelete ? (
        <div className="border-t border-border pt-3">
          <Button
            size="sm"
            variant="outline"
            className="w-full text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 aria-hidden="true" />
            {t("team-help-center.editor.deleteArticle")}
          </Button>
          <ConfirmDialog
            open={confirmDelete}
            onOpenChange={setConfirmDelete}
            title={t("team-help-center.deleteArticle.title")}
            description={t("team-help-center.deleteArticle.description")}
            confirmLabel={t("team-help-center.actions.delete")}
            destructive
            pending={props.deleting}
            onConfirm={confirmArticleDelete}
          />
        </div>
      ) : null}
    </aside>
  );
}
