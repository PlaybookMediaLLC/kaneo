import { useTranslation } from "react-i18next";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import { ArticleCommandPalette } from "./parts/article-command-palette";
import { ArticleContentWorkspace } from "./parts/article-content-workspace";
import { ArticleEditorHeader } from "./parts/article-editor-header";
import { ArticleLoadingState } from "./parts/article-loading-state";
import { ArticleTranslationsPanel } from "./parts/article-translations-panel";
import { useArticleEditor } from "./use-article-editor";

export interface TeamHelpCenterArticlePageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

/** Full-page Help Center article editor with properties sidebar, rich-text Markdown body, and translations. */
export function TeamHelpCenterArticlePage({
  workspaceId,
  params,
  search,
}: TeamHelpCenterArticlePageProps) {
  const { t } = useTranslation("quills");
  const e = useArticleEditor(workspaceId, params, search);
  const current = e.current;
  const pageTitle = current?.title || t("team-help-center.editor.pageTitle");
  const isPublished = current?.status === "published";
  const togglePublish = () => void e.setPublished(!isPublished);
  const saveDraft = () => void e.saveDraft();
  const linkable = e.linkable.data?.articles ?? [];

  return (
    <PageFrame
      titleKey="team-help-center.editor.pageTitle"
      displayTitle={current?.title || undefined}
      variant="app"
      landmark={false}
    >
      <h1 tabIndex={-1} className="sr-only">
        {pageTitle}
      </h1>
      {e.isNew || current ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <ArticleEditorHeader
            title={e.draft.title}
            status={current?.status ?? "draft"}
            isNew={!current}
            tab={e.tab}
            dirty={e.dirty}
            saving={e.saving}
            updatedAt={current?.updatedAt ?? null}
            canEdit={e.canEdit}
            publicUrl={e.publicUrl}
            onBack={e.back}
            onTabChange={e.setTab}
            onSaveDraft={saveDraft}
            onTogglePublish={togglePublish}
          />
          {e.tab === "translations" && current ? (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <TeamStateView
                loading={e.translations.isLoading}
                problem={e.translations.error}
                onRetry={() => void e.translations.refetch()}
              >
                <ArticleTranslationsPanel
                  workspaceId={workspaceId}
                  article={current}
                  translations={e.translations.data}
                  initialLocale={e.focusLocale}
                  aiConfigured={Boolean(e.assistant.data?.aiConfigured)}
                  aiDrafts={e.aiTracker.aiDrafts}
                  pendingLocales={e.aiTracker.pendingLocales}
                  canUpdate={e.team.permissions.update}
                  canDelete={e.team.permissions.delete}
                  onAiRequested={e.aiTracker.startAiRequest}
                  onManualSaved={e.aiTracker.clearAiMarker}
                />
              </TeamStateView>
            </div>
          ) : (
            <ArticleContentWorkspace
              workspaceId={workspaceId}
              article={current}
              draft={e.draft}
              defaultLocale={e.defaultLocale}
              categories={e.categories.data?.categories ?? []}
              linkableArticles={linkable}
              translations={e.translations.data}
              aiDrafts={e.aiTracker.aiDrafts}
              feedbackReasons={e.feedbackReasons.data?.reasons ?? []}
              publicUrl={e.publicUrl}
              validationKey={e.validationKey}
              slugError={e.slugError}
              problem={e.generalProblem}
              staleRemote={e.staleRemote}
              canEdit={e.canEdit}
              canDelete={e.team.permissions.delete}
              deleting={e.deleting}
              onDraftChange={e.patchDraft}
              onStatusChange={(published) => void e.setPublished(published)}
              onReloadRemote={e.reloadRemote}
              onOpenLocale={(locale) => {
                e.setFocusLocale(locale);
                e.setTab("translations");
              }}
              onDelete={e.deleteArticle}
            />
          )}
          <ArticleCommandPalette
            isNew={!current}
            published={isPublished}
            canEdit={e.canEdit}
            publicUrl={e.publicUrl}
            onSaveDraft={saveDraft}
            onTogglePublish={togglePublish}
            onSwitchTab={e.setTab}
            onBack={e.back}
          />
        </div>
      ) : (
        <ArticleLoadingState
          loading={e.articleQuery.isLoading}
          problem={e.articleQuery.error}
          onBack={e.back}
          onRetry={() => void e.articleQuery.refetch()}
        />
      )}
    </PageFrame>
  );
}
