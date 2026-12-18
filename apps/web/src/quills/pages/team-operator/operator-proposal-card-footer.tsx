import { Check, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, CardFooter } from "../../ui/upstream";
import type { OperatorProposalItem } from "./operator-api-types";
import { formatTimestamp } from "./operator-types";

export interface OperatorProposalCardFooterProps {
  proposal: OperatorProposalItem;
  isPending: boolean;
  busy: boolean;
  onOpenReject: () => void;
  onOpenApply: () => void;
}

export function OperatorProposalCardFooter({
  proposal,
  isPending,
  busy,
  onOpenReject,
  onOpenApply,
}: OperatorProposalCardFooterProps) {
  const { t } = useTranslation("quills");

  return (
    <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
      <div className="text-xs text-muted-foreground">
        {proposal.reviewNote ? (
          <span>
            {t("operator.proposals.reviewedNote", {
              note: proposal.reviewNote,
            })}
          </span>
        ) : proposal.reviewedAt ? (
          <span>{formatTimestamp(proposal.reviewedAt)}</span>
        ) : null}
      </div>
      {isPending ? (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={onOpenReject}
          >
            <X className="size-3.5" aria-hidden="true" />
            {t("operator.proposals.reject")}
          </Button>
          <Button type="button" size="sm" disabled={busy} onClick={onOpenApply}>
            <Check className="size-3.5" aria-hidden="true" />
            {t("operator.proposals.approveAndApply")}
          </Button>
        </div>
      ) : null}
    </CardFooter>
  );
}
