import { Check, ShieldAlert, X } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  OperatorProposalItem,
  OperatorProposalStatus,
} from "../../api/team/operator";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Label,
  StatusBadge,
  type StatusTone,
  Textarea,
} from "../../ui/upstream";
import { OperatorDiffTable } from "./operator-diff-table";
import { OperatorEvidenceChips } from "./operator-evidence-chips";
import { formatTimestamp } from "./operator-types";

const STATUS_TONE: Record<OperatorProposalStatus, StatusTone> = {
  pending: "warning",
  applied: "success",
  rejected: "neutral",
  superseded: "neutral",
};

type ReviewMode = "apply" | "reject" | null;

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

function ProposalCardHeader({ proposal }: { proposal: OperatorProposalItem }) {
  const { t } = useTranslation("quills");
  return (
    <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
      <div className="min-w-0 space-y-1">
        <CardTitle className="text-sm font-medium">{proposal.title}</CardTitle>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <Badge variant="outline" className="text-[11px]">
            {t(`operator.proposals.targets.${proposal.targetType}`)}
          </Badge>
          <Badge variant="secondary" className="text-[11px]">
            {t(`operator.proposals.actions.${proposal.action}`)}
          </Badge>
          {proposal.targetId ? (
            <span className="font-mono text-[11px]">
              {t("operator.proposals.targetIdLabel", { id: proposal.targetId })}
            </span>
          ) : null}
          <span>·</span>
          <span>{formatTimestamp(proposal.createdAt)}</span>
        </div>
      </div>
      <StatusBadge tone={STATUS_TONE[proposal.status]}>
        {t(`operator.proposals.statuses.${proposal.status}`)}
      </StatusBadge>
    </CardHeader>
  );
}

function ProposalReviewModal({
  proposal,
  reviewMode,
  reviewNote,
  busy,
  onNoteChange,
  onClose,
  onConfirm,
}: {
  proposal: OperatorProposalItem;
  reviewMode: ReviewMode;
  reviewNote: string;
  busy: boolean;
  onNoteChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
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
              action: t(`operator.proposals.actions.${proposal.action}`),
              target: t(`operator.proposals.targets.${proposal.targetType}`),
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

function ProposalReviewFooterText({
  proposal,
}: {
  proposal: OperatorProposalItem;
}) {
  const { t } = useTranslation("quills");
  if (proposal.reviewNote) {
    return (
      <span>
        {t("operator.proposals.reviewedNote", { note: proposal.reviewNote })}
      </span>
    );
  }
  if (proposal.reviewedAt) {
    return <span>{formatTimestamp(proposal.reviewedAt)}</span>;
  }
  return null;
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
  const [reviewMode, setReviewMode] = useState<ReviewMode>(null);
  const [reviewNote, setReviewNote] = useState("");

  const isPending = proposal.status === "pending";
  const showSettingsHint =
    isPending && proposal.targetType !== "kb_article" && !canManageSettings;

  const openModal = (mode: Exclude<ReviewMode, null>) => {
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
        <ProposalCardHeader proposal={proposal} />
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
        <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div className="text-xs text-muted-foreground">
            <ProposalReviewFooterText proposal={proposal} />
          </div>
          {isPending ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => openModal("reject")}
              >
                <X className="size-3.5" aria-hidden="true" />
                {t("operator.proposals.reject")}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() => openModal("apply")}
              >
                <Check className="size-3.5" aria-hidden="true" />
                {t("operator.proposals.approveAndApply")}
              </Button>
            </div>
          ) : null}
        </CardFooter>
      </Card>

      <ProposalReviewModal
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
