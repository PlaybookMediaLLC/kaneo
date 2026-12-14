import { Flag } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  StatusBadge,
} from "../../ui/upstream";
import {
  formatQaTimestamp,
  QA_REVIEW_STATUS_KEY,
  qaChannelLabelKey,
  REVIEW_STATUS_TONE,
} from "./qa-constants";
import { QaEvaluationFooter } from "./qa-evaluation-footer";
import type { QaEvaluationItem } from "./qa-types";

export interface QaEvaluationCardProps {
  workspaceId: string;
  evaluation: QaEvaluationItem;
  scorecardName: string | null;
  canUpdate: boolean;
  canManageSettings: boolean;
  busy: boolean;
  onMarkReviewed: (evaluationId: string) => void;
  onDismiss: (evaluationId: string) => void;
  onAddToEval: (evaluationId: string) => void;
}

export function QaEvaluationCard({
  workspaceId,
  evaluation,
  scorecardName,
  canUpdate,
  canManageSettings,
  busy,
  onMarkReviewed,
  onDismiss,
  onAddToEval,
}: QaEvaluationCardProps) {
  const { t } = useTranslation("quills");
  const channelKey = qaChannelLabelKey(evaluation.channel);
  const channelLabel = channelKey ? t(channelKey) : evaluation.channel;
  const [scoreVariant, statusTone, passLabel] = evaluation.passed
    ? (["success", "success", t("qa-releases.qa.evaluations.passed")] as const)
    : ([
        "error",
        "destructive",
        t("qa-releases.qa.evaluations.failed"),
      ] as const);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={scoreVariant}>
              {t("qa-releases.qa.evaluations.overallScore", {
                score: evaluation.overallScore,
              })}
            </Badge>
            <StatusBadge tone={statusTone}>{passLabel}</StatusBadge>
            {evaluation.flagged ? (
              <Badge variant="warning">
                <Flag className="size-3" aria-hidden="true" />
                {t("qa-releases.qa.evaluations.flagged")}
              </Badge>
            ) : null}
            <Badge variant="outline">{channelLabel}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
            {scorecardName ? (
              <span>
                {t("qa-releases.qa.evaluations.scorecardLabel", {
                  name: scorecardName,
                })}
              </span>
            ) : null}
            <span>
              {evaluation.evaluatorType === "ai"
                ? t("qa-releases.qa.evaluations.evaluatorAi")
                : t("qa-releases.qa.evaluations.evaluatorHuman")}
            </span>
            <span>{formatQaTimestamp(evaluation.createdAt)}</span>
          </div>
        </div>
        <StatusBadge tone={REVIEW_STATUS_TONE[evaluation.reviewStatus]}>
          {t(QA_REVIEW_STATUS_KEY[evaluation.reviewStatus])}
        </StatusBadge>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {evaluation.summary ? (
          <p className="text-sm text-foreground">{evaluation.summary}</p>
        ) : null}
        {evaluation.criteriaScores.length > 0 ? (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              {t("qa-releases.qa.evaluations.criteriaBreakdown")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {evaluation.criteriaScores.map((item) => (
                <Badge
                  key={item.criterionId}
                  variant={item.passed ? "secondary" : "error"}
                  className="font-normal"
                >
                  <span>{item.name ?? item.criterionId}</span>
                  <span className="font-mono tabular-nums">
                    {`${item.score}%`}
                  </span>
                </Badge>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
      <QaEvaluationFooter
        workspaceId={workspaceId}
        evaluation={evaluation}
        canUpdate={canUpdate}
        canManageSettings={canManageSettings}
        busy={busy}
        onMarkReviewed={onMarkReviewed}
        onDismiss={onDismiss}
        onAddToEval={onAddToEval}
      />
    </Card>
  );
}
