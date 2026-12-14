import { ShieldAlert } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  AlertDescription,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusBadge,
  type StatusTone,
} from "../../ui/upstream";
import type {
  OperatorProposalItem,
  OperatorProposalStatus,
} from "./operator-api-types";
import { OperatorDiffTable } from "./operator-diff-table";
import { OperatorEvidenceChips } from "./operator-evidence-chips";
import { OperatorProposalCardFooter } from "./operator-proposal-card-footer";
import {
  OperatorProposalReviewModal,
  type ProposalReviewMode,
} from "./operator-proposal-review-modal";
import {
  formatTimestamp,
  OPERATOR_PROPOSAL_ACTION_KEY,
  OPERATOR_PROPOSAL_STATUS_KEY,
  OPERATOR_PROPOSAL_TARGET_KEY,
} from "./operator-types";

const STATUS_TONE: Record<OperatorProposalStatus, StatusTone> = {
  pending: "warning",
  applied: "success",
  rejected: "neutral",
  superseded: "neutral",
};

export interface OperatorProposalCardProps {
  proposal: OperatorProposalItem;
  canManageSettings: boolean;
  busy: boolean;
  errorMessage: string | null;
  onApply: (
    proposal: OperatorProposalItem,
    reviewNote?: string,
  ) => Promise<boolean>;
  onReject: (
    proposal: OperatorProposalItem,
    reviewNote?: string,
  ) => Promise<boolean>;
}

export function OperatorProposalCard({
  proposal,
  canManageSettings,
  busy,
  errorMessage,
  onApply,
  onReject,
}: OperatorProposalCardProps) {
  const { t } = useTranslation("quills");
  const [reviewMode, setReviewMode] = useState<ProposalReviewMode>(null);
  const [reviewNote, setReviewNote] = useState("");

  const isPending = proposal.status === "pending";
  const showSettingsHint =
    isPending && proposal.targetType !== "kb_article" && !canManageSettings;

  const openModal = (mode: Exclude<ProposalReviewMode, null>) => {
    setReviewNote("");
    setReviewMode(mode);
  };

  const handleConfirm = async () => {
    const trimmed = reviewNote.trim() || undefined;
    const handler = reviewMode === "apply" ? onApply : onReject;
    const ok = await handler(proposal, trimmed);
    if (ok) setReviewMode(null);
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
          <div className="min-w-0 space-y-1">
            <CardTitle className="text-sm font-medium">
              {proposal.title}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <Badge variant="outline" className="text-xs">
                {t(OPERATOR_PROPOSAL_TARGET_KEY[proposal.targetType])}
              </Badge>
              <Badge variant="secondary" className="text-xs">
                {t(OPERATOR_PROPOSAL_ACTION_KEY[proposal.action])}
              </Badge>
              {proposal.targetId ? (
                <span className="font-mono text-xs">
                  {t("operator.proposals.targetIdLabel", {
                    id: proposal.targetId,
                  })}
                </span>
              ) : null}
              <span>{formatTimestamp(proposal.createdAt)}</span>
            </div>
          </div>
          <StatusBadge tone={STATUS_TONE[proposal.status]}>
            {t(OPERATOR_PROPOSAL_STATUS_KEY[proposal.status])}
          </StatusBadge>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {proposal.rationale}
          </p>
          <OperatorDiffTable diff={proposal.diff} />
          <OperatorEvidenceChips items={proposal.evidenceRefs} />
          {showSettingsHint ? (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldAlert className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{t("operator.proposals.manageSettingsNotice")}</span>
            </div>
          ) : null}
          {errorMessage ? (
            <Alert variant="error" role="alert">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
        <OperatorProposalCardFooter
          proposal={proposal}
          isPending={isPending}
          busy={busy}
          onOpenReject={() => openModal("reject")}
          onOpenApply={() => openModal("apply")}
        />
      </Card>

      <OperatorProposalReviewModal
        proposal={proposal}
        reviewMode={reviewMode}
        reviewNote={reviewNote}
        busy={busy}
        onNoteChange={setReviewNote}
        onClose={() => setReviewMode(null)}
        onConfirm={() => void handleConfirm()}
      />
    </>
  );
}
