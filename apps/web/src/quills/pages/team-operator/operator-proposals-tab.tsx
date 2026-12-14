import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useApplyOperatorProposal } from "../../hooks/team/use-apply-operator-proposal";
import { useListOperatorProposals } from "../../hooks/team/use-list-operator-proposals";
import { useRejectOperatorProposal } from "../../hooks/team/use-reject-operator-proposal";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { EmptyState } from "../../ui/empty-state";
import { Button, toast } from "../../ui/upstream";
import type { OperatorProposalItem } from "./operator-api-types";
import { OperatorProposalCard } from "./operator-proposal-card";
import { resolveProposalErrorKey } from "./operator-proposal-helpers";
import {
  OperatorProposalsFilterBar,
  type ProposalStatusFilter,
  type ProposalTargetFilter,
} from "./operator-proposals-filter-bar";

export interface OperatorProposalsTabProps {
  workspaceId: string;
  onNewProposal: () => void;
}

export function OperatorProposalsTab({
  workspaceId,
  onNewProposal,
}: OperatorProposalsTabProps) {
  const { t } = useTranslation("quills");
  const { viewer, permissions } = useTeamRuntime();
  const [status, setStatus] = useState<ProposalStatusFilter>("pending");
  const [targetType, setTargetType] = useState<ProposalTargetFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});

  const proposalsQuery = useListOperatorProposals(
    {
      param: { workspaceId },
      query: {
        ...(status === "all" ? {} : { status }),
        ...(targetType === "all" ? {} : { targetType }),
        limit: "50",
      },
    },
    viewer,
  );
  const applyProposal = useApplyOperatorProposal(viewer);
  const rejectProposal = useRejectOperatorProposal(viewer);

  const runDecision = async (
    mode: "apply" | "reject",
    proposal: OperatorProposalItem,
    reviewNote?: string,
  ): Promise<boolean> => {
    setBusyId(proposal.id);
    setErrorById((prev) => {
      if (!(proposal.id in prev)) return prev;
      const next = { ...prev };
      delete next[proposal.id];
      return next;
    });
    try {
      const input = {
        param: { workspaceId, proposalId: proposal.id },
        json: reviewNote ? { reviewNote } : {},
      };
      if (mode === "apply") {
        await applyProposal.mutateAsync(input);
        toast.success(t("operator.proposals.appliedToast"));
      } else {
        await rejectProposal.mutateAsync(input);
        toast.success(t("operator.proposals.rejectedToast"));
      }
      return true;
    } catch (error) {
      const msg = t(resolveProposalErrorKey(error, proposal.targetType));
      setErrorById((prev) => ({ ...prev, [proposal.id]: msg }));
      toast.error(msg);
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const items = proposalsQuery.data?.items ?? [];

  return (
    <div className="space-y-4">
      <OperatorProposalsFilterBar
        status={status}
        targetType={targetType}
        onStatusChange={setStatus}
        onTargetChange={setTargetType}
        onNewProposal={onNewProposal}
      />

      <TeamStateView
        loading={proposalsQuery.isPending}
        problem={proposalsQuery.error}
        onRetry={() => void proposalsQuery.refetch()}
      >
        {items.length === 0 ? (
          <EmptyState
            title={t("operator.proposals.emptyTitle")}
            description={t("operator.proposals.emptyDescription")}
            actions={
              <Button type="button" size="sm" onClick={onNewProposal}>
                <Plus className="size-3.5" aria-hidden="true" />
                {t("operator.proposals.newProposal")}
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {items.map((proposal) => (
              <OperatorProposalCard
                key={proposal.id}
                proposal={proposal}
                canManageSettings={permissions.manageSettings}
                busy={busyId === proposal.id}
                errorMessage={errorById[proposal.id] ?? null}
                onApply={(item, note) => runDecision("apply", item, note)}
                onReject={(item, note) => runDecision("reject", item, note)}
              />
            ))}
          </div>
        )}
      </TeamStateView>
    </div>
  );
}
