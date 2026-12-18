import { Link } from "@tanstack/react-router";
import { Check, ExternalLink, FlaskConical, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { teamHref } from "../../team/team-href";
import { Badge, Button, CardFooter } from "../../ui/upstream";
import type { QaEvaluationItem } from "./qa-types";

export interface QaEvaluationFooterProps {
  workspaceId: string;
  evaluation: QaEvaluationItem;
  canUpdate: boolean;
  canManageSettings: boolean;
  busy: boolean;
  onMarkReviewed: (evaluationId: string) => void;
  onDismiss: (evaluationId: string) => void;
  onAddToEval: (evaluationId: string) => void;
}

export function QaEvaluationFooter({
  workspaceId,
  evaluation,
  canUpdate,
  canManageSettings,
  busy,
  onMarkReviewed,
  onDismiss,
  onAddToEval,
}: QaEvaluationFooterProps) {
  const { t } = useTranslation("quills");
  const canReview = canUpdate && evaluation.reviewStatus !== "reviewed";
  const canDismiss = canUpdate && evaluation.reviewStatus !== "dismissed";
  const canPromoteEval =
    canManageSettings && evaluation.reviewStatus !== "added_to_eval";

  return (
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
          <Badge variant="outline" className="font-mono text-xs">
            {t("qa-releases.qa.evaluations.addedToEvalBadge", {
              caseKey: evaluation.evalCaseId,
            })}
          </Badge>
        ) : null}
      </div>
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
    </CardFooter>
  );
}
