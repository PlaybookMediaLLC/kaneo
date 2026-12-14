import { useTranslation } from "react-i18next";
import { ListHeader } from "../../ui/inbox/list-header";
import { PageFrame } from "../../ui/page-frame";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../../ui/upstream";
import { QaEvaluationsTab } from "./qa-evaluations-tab";
import { QaGradeDialog } from "./qa-grade-dialog";
import { QaMetricsStrip } from "./qa-metrics-strip";
import { QaScorecardDialog } from "./qa-scorecard-dialog";
import { QaScorecardsTab } from "./qa-scorecards-tab";
import { useQaMonitorsPage } from "./use-qa-monitors-page";

export interface TeamQaMonitorsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function TeamQaMonitorsPage({ workspaceId }: TeamQaMonitorsPageProps) {
  const { t } = useTranslation("quills");
  const state = useQaMonitorsPage(workspaceId);

  return (
    <PageFrame titleKey="qa-releases.qa.title" variant="app" landmark={false}>
      <ListHeader title={t("qa-releases.qa.title")} />
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-6 py-5">
        <p className="text-xs text-muted-foreground">
          {t("qa-releases.qa.description")}
        </p>
        <QaMetricsStrip
          metrics={state.metricsQuery.data}
          loading={state.metricsQuery.isPending}
        />
        <Tabs value={state.tab} onValueChange={state.setTab} className="gap-4">
          <TabsList>
            <TabsTab value="review-queue">
              {t("qa-releases.qa.tabs.reviewQueue")}
            </TabsTab>
            <TabsTab value="scorecards">
              {t("qa-releases.qa.tabs.scorecards")}
            </TabsTab>
          </TabsList>
          <TabsPanel value="review-queue">
            <QaEvaluationsTab
              workspaceId={workspaceId}
              evaluations={state.evaluations}
              scorecardNameById={state.scorecardNameById}
              loading={state.evaluationsQuery.isPending}
              problem={state.evaluationsQuery.error}
              flaggedOnly={state.flaggedOnly}
              reviewStatus={state.reviewStatus}
              channel={state.channel}
              canUpdate={state.permissions.update}
              canManageSettings={state.permissions.manageSettings}
              busyEvaluationId={state.busyEvaluationId}
              onFlaggedOnlyChange={state.setFlaggedOnly}
              onReviewStatusChange={state.setReviewStatus}
              onChannelChange={state.setChannel}
              onRetry={() => void state.evaluationsQuery.refetch()}
              onOpenGradeDialog={() => {
                state.setGradeError(null);
                state.setGradeOpen(true);
              }}
              onMarkReviewed={(id) => void state.handleReview(id, "reviewed")}
              onDismiss={(id) => void state.handleReview(id, "dismissed")}
              onAddToEval={(id) => void state.handleAddToEval(id)}
            />
          </TabsPanel>
          <TabsPanel value="scorecards">
            <QaScorecardsTab
              scorecards={state.scorecards}
              loading={state.scorecardsQuery.isPending}
              problem={state.scorecardsQuery.error}
              canManageSettings={state.permissions.manageSettings}
              togglingId={state.togglingId}
              deletingId={state.deletingId}
              onRetry={() => void state.scorecardsQuery.refetch()}
              onCreate={() => {
                state.setEditingScorecard(null);
                state.setScorecardError(null);
                state.setScorecardDialogOpen(true);
              }}
              onEdit={(sc) => {
                state.setEditingScorecard(sc);
                state.setScorecardError(null);
                state.setScorecardDialogOpen(true);
              }}
              onToggleEnabled={(sc, enabled) =>
                void state.handleToggleScorecard(sc, enabled)
              }
              onDelete={state.handleDeleteScorecard}
            />
          </TabsPanel>
        </Tabs>
      </div>
      <QaGradeDialog
        open={state.gradeOpen}
        scorecards={state.scorecards}
        saving={state.grading}
        errorMessage={state.gradeError}
        onOpenChange={state.setGradeOpen}
        onSubmit={state.handleGradeSubmit}
      />
      <QaScorecardDialog
        open={state.scorecardDialogOpen}
        scorecard={state.editingScorecard}
        saving={state.savingScorecard}
        errorMessage={state.scorecardError}
        onOpenChange={state.setScorecardDialogOpen}
        onSubmit={state.handleSaveScorecard}
      />
    </PageFrame>
  );
}
