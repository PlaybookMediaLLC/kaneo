import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { TeamStateView } from "../../team/team-state-view";
import { EmptyState } from "../../ui/empty-state";
import type { QaReviewStatusFilter } from "./qa-constants";
import { QaEvaluationCard } from "./qa-evaluation-card";
import { QaEvaluationsFilterBar } from "./qa-evaluations-filter-bar";
import type { QaEvaluationItem } from "./qa-types";

export interface QaEvaluationsTabProps {
  workspaceId: string;
  evaluations: QaEvaluationItem[];
  scorecardNameById: Map<string, string>;
  loading: boolean;
  problem: PortalProblem | null;
  flaggedOnly: boolean;
  reviewStatus: QaReviewStatusFilter;
  channel: string;
  canUpdate: boolean;
  canManageSettings: boolean;
  busyEvaluationId: string | null;
  onFlaggedOnlyChange: (value: boolean) => void;
  onReviewStatusChange: (value: QaReviewStatusFilter) => void;
  onChannelChange: (value: string) => void;
  onRetry: () => void;
  onOpenGradeDialog: () => void;
  onMarkReviewed: (evaluationId: string) => void;
  onDismiss: (evaluationId: string) => void;
  onAddToEval: (evaluationId: string) => void;
}

export function QaEvaluationsTab({
  workspaceId,
  evaluations,
  scorecardNameById,
  loading,
  problem,
  flaggedOnly,
  reviewStatus,
  channel,
  canUpdate,
  canManageSettings,
  busyEvaluationId,
  onFlaggedOnlyChange,
  onReviewStatusChange,
  onChannelChange,
  onRetry,
  onOpenGradeDialog,
  onMarkReviewed,
  onDismiss,
  onAddToEval,
}: QaEvaluationsTabProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="space-y-4">
      <QaEvaluationsFilterBar
        flaggedOnly={flaggedOnly}
        reviewStatus={reviewStatus}
        channel={channel}
        canUpdate={canUpdate}
        onFlaggedOnlyChange={onFlaggedOnlyChange}
        onReviewStatusChange={onReviewStatusChange}
        onChannelChange={onChannelChange}
        onOpenGradeDialog={onOpenGradeDialog}
      />

      <TeamStateView loading={loading} problem={problem} onRetry={onRetry}>
        {evaluations.length === 0 ? (
          <EmptyState
            title={t("qa-releases.qa.evaluations.emptyTitle")}
            description={t("qa-releases.qa.evaluations.emptyDescription")}
          />
        ) : (
          <div className="space-y-3">
            {evaluations.map((evaluation) => (
              <QaEvaluationCard
                key={evaluation.id}
                workspaceId={workspaceId}
                evaluation={evaluation}
                scorecardName={
                  scorecardNameById.get(evaluation.scorecardId) ?? null
                }
                canUpdate={canUpdate}
                canManageSettings={canManageSettings}
                busy={busyEvaluationId === evaluation.id}
                onMarkReviewed={onMarkReviewed}
                onDismiss={onDismiss}
                onAddToEval={onAddToEval}
              />
            ))}
          </div>
        )}
      </TeamStateView>
    </div>
  );
}
