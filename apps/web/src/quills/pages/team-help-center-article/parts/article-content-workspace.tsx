import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GetHelpCenterArticleResponse } from "../../../api/team/get-help-center-article";
import type { ListHelpCenterArticleFeedbackReasonsResponse } from "../../../api/team/list-help-center-article-feedback-reasons";
import type { ListHelpCenterArticleTranslationsResponse } from "../../../api/team/list-help-center-article-translations";
import type { ListHelpCenterArticlesResponse } from "../../../api/team/list-help-center-articles";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import type { PortalProblem } from "../../../core/types";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Textarea,
} from "../../../ui/upstream";
import type { AiDraftMap } from "../ai-draft-tracker";
import { TITLE_MAX, type ArticleDraft } from "../article-save";
import { ArticleActionProblem } from "./article-action-problem";
import { ArticleBodyEditor } from "./article-body-editor";
import { ArticlePropertiesSidebar } from "./article-properties-sidebar";

type Category = ListHelpCenterCategoriesResponse["categories"][number];
type ListedArticle = ListHelpCenterArticlesResponse["articles"][number];
type FeedbackReason =
  ListHelpCenterArticleFeedbackReasonsResponse["reasons"][number];

export interface ArticleContentWorkspaceProps {
  workspaceId: string;
  article: GetHelpCenterArticleResponse | null;
  draft: ArticleDraft;
  defaultLocale: string;
  categories: readonly Category[];
  linkableArticles: readonly ListedArticle[];
  translations: ListHelpCenterArticleTranslationsResponse | undefined;
  aiDrafts: AiDraftMap;
  feedbackReasons: readonly FeedbackReason[];
  publicUrl: string | null;
  validationKey: string | null;
  slugError: string | null;
  problem: PortalProblem | null;
  staleRemote: boolean;
  canEdit: boolean;
  canDelete: boolean;
  deleting: boolean;
  onDraftChange: (patch: Partial<ArticleDraft>) => void;
  onStatusChange: (published: boolean) => void;
  onReloadRemote: () => void;
  onOpenLocale: (locale: string) => void;
  onDelete: () => Promise<void>;
}

/** Main split editor area: title + TipTap Markdown body on the left, properties sidebar on the right. */
export function ArticleContentWorkspace(props: ArticleContentWorkspaceProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <div className="min-w-0 flex-1 lg:overflow-y-auto">
        <div className="mx-auto grid w-full max-w-3xl gap-5 px-6 py-8">
          {props.staleRemote ? (
            <Alert>
              <RefreshCw aria-hidden="true" className="size-4" />
              <AlertTitle>
                {t("team-help-center.editor.remoteChangedTitle")}
              </AlertTitle>
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                <span>{t("team-help-center.editor.remoteChangedBody")}</span>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={props.onReloadRemote}
                >
                  {t("team-help-center.editor.reloadLatest")}
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          <ArticleActionProblem problem={props.problem} />
          {props.validationKey ? (
            <p role="alert" className="text-sm text-destructive">
              {t(props.validationKey)}
            </p>
          ) : null}

          <Textarea
            unstyled
            aria-label={t("team-help-center.editor.titleField")}
            placeholder={t("team-help-center.editor.titlePlaceholder")}
            maxLength={TITLE_MAX}
            rows={1}
            readOnly={!props.canEdit}
            value={props.draft.title}
            onChange={(event) =>
              props.onDraftChange({ title: event.target.value })
            }
            className="w-full text-3xl font-bold leading-tight tracking-tight [&_textarea]:min-h-0 [&_textarea]:resize-none [&_textarea]:px-0"
          />

          <ArticleBodyEditor
            workspaceId={props.workspaceId}
            articleId={props.article?.id}
            defaultLocale={props.defaultLocale}
            value={props.draft.content}
            readOnly={!props.canEdit}
            linkableArticles={props.linkableArticles}
            onChange={(content) => props.onDraftChange({ content })}
          />
        </div>
      </div>

      <ArticlePropertiesSidebar
        article={props.article}
        draft={props.draft}
        categories={props.categories}
        translations={props.translations}
        aiDrafts={props.aiDrafts}
        feedbackReasons={props.feedbackReasons}
        publicUrl={props.publicUrl}
        slugError={props.slugError}
        canEdit={props.canEdit}
        canDelete={props.canDelete}
        deleting={props.deleting}
        onDraftChange={props.onDraftChange}
        onStatusChange={props.onStatusChange}
        onOpenLocale={props.onOpenLocale}
        onDelete={props.onDelete}
      />
    </div>
  );
}
