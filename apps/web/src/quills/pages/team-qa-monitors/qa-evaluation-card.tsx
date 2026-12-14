import { Link } from "@tanstack/react-router";
import { Check, ExternalLink, Flag, FlaskConical, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { QaEvaluationItem } from "../../api/team/qa-monitors";
import { teamHref } from "../../team/team-href";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  StatusBadge,
} from "../../ui/upstream";
import { formatQaTimestamp, REVIEW_STATUS_TONE } from "./qa-constants";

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

function EvaluationActionBar({
  evaluation,
  canUpdate,
  canManageSettings,
  busy,
  onMarkReviewed,
  onDismiss,
  onAddToEval,
}: {
  evaluation: QaEvaluationItem;
  canUpdate: boolean;
  canManageSettings: boolean;
  busy: boolean;
  onMarkReviewed: (id: string) => void;
  onDismiss: (id: string) => void;
  onAddToEval: (id: string) => void;
}) {
  const { t } = useTranslation("quills");
  const canReview = canUpdate && evaluation.reviewStatus !== "reviewed";
  const canDismiss = canUpdate && evaluation.reviewStatus !== "dismissed";
  const canPromoteEval =
    canManageSettings && evaluation.reviewStatus !== "added_to_eval";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {canReview ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => onMarkReviewed(evaluation.id)}
        >
          <Check className="size-3.5" aria-hidden="true" />
          {t("qa-releases.qa.evaluations.markReviewed")}
        </Button>
      ) : null}
      {canDismiss ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => onDismiss(evaluation.id)}
        >
          <X className="size-3.5" aria-hidden="true" />
          {t("qa-releases.qa.evaluations.dismiss")}
        </Button>
      ) : null}
      {canPromoteEval ? (
        <Button
          type="button"
          size="sm"
          disabled={busy}
          onClick={() => onAddToEval(evaluation.id)}
        >
          <FlaskConical className="size-3.5" aria-hidden="true" />
          {t("qa-releases.qa.evaluations.addToEval")}
        </Button>
      ) : null}
    </div>
  );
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
  const channelLabel = t(`qa-releases.channels.${evaluation.channel}`, {
    defaultValue: evaluation.channel,
  });

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={evaluation.passed ? "success" : "error"}>
              {t("qa-releases.qa.evaluations.overallScore", {
                score: evaluation.overallScore,
              })}
            </Badge>
            <StatusBadge tone={evaluation.passed ? "success" : "destructive"}>
              {evaluation.passed
                ? t("qa-releases.qa.evaluations.passed")
                : t("qa-releases.qa.evaluations.failed")}
            </StatusBadge>
            {evaluation.flagged ? (
              <Badge variant="warning">
                <Flag className="size-3" aria-hidden="true" />
                {t("qa-releases.qa.evaluations.flagged")}
              </Badge>
            ) : null}
            <Badge variant="outline">{channelLabel}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {scorecardName ? (
              <span>
                {t("qa-releases.qa.evaluations.scorecardLabel", {
                  name: scorecardName,
                })}
              </span>
            ) : null}
            <span>·</span>
            <span>
              {evaluation.evaluatorType === "ai"
                ? t("qa-releases.qa.evaluations.evaluatorAi")
                : t("qa-releases.qa.evaluations.evaluatorHuman")}
            </span>
            <span>·</span>
            <span>{formatQaTimestamp(evaluation.createdAt)}</span>
          </div>
        </div>
        <StatusBadge tone={REVIEW_STATUS_TONE[evaluation.reviewStatus]}>
          {t(`qa-releases.qa.filters.statuses.${evaluation.reviewStatus}`)}
        </StatusBadge>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {evaluation.summary ? (
          <p className="text-sm text-foreground">{evaluation.summary}</p>
        ) : null}
        {evaluation.criteriaScores.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {evaluation.criteriaScores.map((item) => (
              <Badge
                key={item.criterionId}
                variant={item.passed ? "secondary" : "error"}
                className="font-normal"
              >
                <span>{item.name ?? item.criterionId}</span>
                <span className="font-mono tabular-nums">{item.score}%</span>
              </Badge>
            ))}
          </div>
        ) : null}
      </CardContent>
      <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <Link
            to={teamHref(
              workspaceId,
              `/conversations/${encodeURIComponent(evaluation.conversationId)}`,
            )}
            className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2"
          >
            <ExternalLink className="size-3" aria-hidden="true" />
            {t("qa-releases.qa.evaluations.openConversation")}
          </Link>
          {evaluation.evalCaseId ? (
            <Badge variant="outline" className="font-mono text-[11px]">
              {t("qa-releases.qa.evaluations.addedToEvalBadge", {
                caseKey: evaluation.evalCaseId,
              })}
            </Badge>
          ) : null}
        </div>
        <EvaluationActionBar
          evaluation={evaluation}
          canUpdate={canUpdate}
          canManageSettings={canManageSettings}
          busy={busy}
          onMarkReviewed={onMarkReviewed}
          onDismiss={onDismiss}
          onAddToEval={onAddToEval}
        />
      </CardFooter>
    </Card>
  );
}
