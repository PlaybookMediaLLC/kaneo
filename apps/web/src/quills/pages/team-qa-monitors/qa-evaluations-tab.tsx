import { ClipboardCheck } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { QaEvaluationItem } from "../../api/team/qa-monitors";
import type { PortalProblem } from "../../core/types";
import { TeamStateView } from "../../team/team-state-view";
import { EmptyState } from "../../ui/empty-state";
import {
  Button,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from "../../ui/upstream";
import {
  QA_CHANNELS,
  QA_REVIEW_STATUS_FILTERS,
  type QaReviewStatusFilter,
} from "./qa-constants";
import { QaEvaluationCard } from "./qa-evaluation-card";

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

function EvaluationsFilterBar({
  flaggedOnly,
  reviewStatus,
  channel,
  canUpdate,
  onFlaggedOnlyChange,
  onReviewStatusChange,
  onChannelChange,
  onOpenGradeDialog,
}: {
  flaggedOnly: boolean;
  reviewStatus: QaReviewStatusFilter;
  channel: string;
  canUpdate: boolean;
  onFlaggedOnlyChange: (value: boolean) => void;
  onReviewStatusChange: (value: QaReviewStatusFilter) => void;
  onChannelChange: (value: string) => void;
  onOpenGradeDialog: () => void;
}) {
  const { t } = useTranslation("quills");
  const flaggedOnlyId = useId();
  const statusOptions = QA_REVIEW_STATUS_FILTERS.map((value) => ({
    value,
    label: t(`qa-releases.qa.filters.statuses.${value}`),
  }));
  const channelOptions = [
    { value: "all", label: t("qa-releases.channels.all") },
    ...QA_CHANNELS.map((value) => ({
      value,
      label: t(`qa-releases.channels.${value}`),
    })),
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm">
          <Switch
            id={flaggedOnlyId}
            checked={flaggedOnly}
            onCheckedChange={onFlaggedOnlyChange}
          />
          <Label
            htmlFor={flaggedOnlyId}
            className="cursor-pointer text-xs font-medium"
          >
            {t("qa-releases.qa.filters.flaggedOnly")}
          </Label>
        </div>
        <Select
          items={statusOptions}
          value={reviewStatus}
          onValueChange={(value) => {
            if (value) onReviewStatusChange(value as QaReviewStatusFilter);
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-40"
            aria-label={t("qa-releases.qa.filters.reviewStatusLabel")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {statusOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select
          items={channelOptions}
          value={channel}
          onValueChange={(value) => {
            if (value) onChannelChange(value);
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-40"
            aria-label={t("qa-releases.qa.filters.channelLabel")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {channelOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      {canUpdate ? (
        <Button type="button" size="sm" onClick={onOpenGradeDialog}>
          <ClipboardCheck className="size-3.5" aria-hidden="true" />
          {t("qa-releases.qa.evaluations.gradeButton")}
        </Button>
      ) : null}
    </div>
  );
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
      <EvaluationsFilterBar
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
