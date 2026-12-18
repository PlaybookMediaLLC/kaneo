import { FileDiff, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge, Button } from "../../ui/upstream";
import type { OperatorSuggestedProposal } from "./operator-api-types";
import {
  OPERATOR_PROPOSAL_ACTION_KEY,
  OPERATOR_PROPOSAL_TARGET_KEY,
} from "./operator-types";

export interface OperatorSuggestedProposalCardProps {
  suggested: OperatorSuggestedProposal;
  onCreateProposal: () => void;
}

export function OperatorSuggestedProposalCard({
  suggested,
  onCreateProposal,
}: OperatorSuggestedProposalCardProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3.5 py-3">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
          <span className="font-medium text-foreground">
            {t("operator.chat.suggestedTitle")}
          </span>
          <Badge variant="outline" className="text-xs">
            {t(OPERATOR_PROPOSAL_TARGET_KEY[suggested.targetType])}
          </Badge>
          <Badge variant="secondary" className="text-xs">
            {t(OPERATOR_PROPOSAL_ACTION_KEY[suggested.action])}
          </Badge>
        </div>
        <p className="text-sm font-medium text-foreground">{suggested.title}</p>
        <p className="text-xs text-muted-foreground">{suggested.rationale}</p>
      </div>
      <Button type="button" size="sm" onClick={onCreateProposal}>
        <FileDiff className="size-3.5" aria-hidden="true" />
        {t("operator.chat.createProposalCta")}
      </Button>
    </div>
  );
}
