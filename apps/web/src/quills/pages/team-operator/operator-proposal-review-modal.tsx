import { useId } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog, Label, Textarea } from "../../ui/upstream";
import type { OperatorProposalItem } from "./operator-api-types";
import {
  OPERATOR_PROPOSAL_ACTION_KEY,
  OPERATOR_PROPOSAL_TARGET_KEY,
} from "./operator-types";

export type ProposalReviewMode = "apply" | "reject" | null;

export interface OperatorProposalReviewModalProps {
  proposal: OperatorProposalItem;
  reviewMode: ProposalReviewMode;
  reviewNote: string;
  busy: boolean;
  onNoteChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export function OperatorProposalReviewModal({
  proposal,
  reviewMode,
  reviewNote,
  busy,
  onNoteChange,
  onClose,
  onConfirm,
}: OperatorProposalReviewModalProps) {
  const { t } = useTranslation("quills");
  const noteId = useId();
  const isApply = reviewMode === "apply";

  return (
    <ConfirmDialog
      open={reviewMode !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t(
        isApply
          ? "operator.proposals.confirmApplyTitle"
          : "operator.proposals.confirmRejectTitle",
      )}
      description={
        isApply
          ? t("operator.proposals.confirmApplyDescription", {
              action: t(OPERATOR_PROPOSAL_ACTION_KEY[proposal.action]),
              target: t(OPERATOR_PROPOSAL_TARGET_KEY[proposal.targetType]),
            })
          : t("operator.proposals.confirmRejectDescription")
      }
      confirmLabel={t(
        isApply
          ? "operator.proposals.approveAndApply"
          : "operator.proposals.reject",
      )}
      pendingLabel={t(
        isApply
          ? "operator.proposals.applying"
          : "operator.proposals.rejecting",
      )}
      pending={busy}
      destructive={!isApply}
      onConfirm={onConfirm}
    >
      <div className="space-y-1.5">
        <Label htmlFor={noteId}>
          {t("operator.proposals.reviewNoteLabel")}
        </Label>
        <Textarea
          id={noteId}
          rows={2}
          maxLength={1000}
          placeholder={t("operator.proposals.reviewNotePlaceholder")}
          value={reviewNote}
          onChange={(e) => onNoteChange(e.target.value)}
        />
      </div>
    </ConfirmDialog>
  );
}
