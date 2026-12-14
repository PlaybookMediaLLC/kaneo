import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  OperatorProposalItem,
  OperatorProposalStatus,
  OperatorProposalTarget,
} from "../../api/team/operator";
import {
  useApplyOperatorProposal,
  useOperatorProposals,
  useRejectOperatorProposal,
} from "../../hooks/team/use-operator";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { EmptyState } from "../../ui/empty-state";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from "../../ui/upstream";
import { OperatorProposalCard } from "./operator-proposal-card";
import { resolveProposalErrorKey } from "./operator-proposal-helpers";

type StatusFilter = "all" | OperatorProposalStatus;
type TargetFilter = "all" | OperatorProposalTarget;

const STATUS_FILTERS: readonly StatusFilter[] = [
  "pending",
  "applied",
  "rejected",
  "all",
];
const TARGET_FILTERS: readonly TargetFilter[] = [
  "all",
  "kb_article",
  "agent_skill",
  "assistant_guidance",
];

export interface OperatorProposalsTabProps {
  workspaceId: string;
  onNewProposal: () => void;
}

function ProposalsFilterBar({
  status,
  targetType,
  onStatusChange,
  onTargetChange,
  onNewProposal,
}: {
  status: StatusFilter;
  targetType: TargetFilter;
  onStatusChange: (status: StatusFilter) => void;
  onTargetChange: (target: TargetFilter) => void;
  onNewProposal: () => void;
}) {
  const { t } = useTranslation("quills");
  const statusItems = STATUS_FILTERS.map((value) => ({
    value,
    label: t(`operator.proposals.statuses.${value}`),
  }));
  const targetItems = TARGET_FILTERS.map((value) => ({
    value,
    label: t(`operator.proposals.targets.${value}`),
  }));
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          items={statusItems}
          value={status}
          onValueChange={(value) => {
            if (value) onStatusChange(value as StatusFilter);
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-40"
            aria-label={t("operator.proposals.filterStatus")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {statusItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          items={targetItems}
          value={targetType}
          onValueChange={(value) => {
            if (value) onTargetChange(value as TargetFilter);
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-48"
            aria-label={t("operator.proposals.filterTarget")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {targetItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Button type="button" size="sm" onClick={onNewProposal}>
        <Plus className="size-3.5" aria-hidden="true" />
        {t("operator.proposals.newProposal")}
      </Button>
    </div>
  );
}

export function OperatorProposalsTab({
  workspaceId,
  onNewProposal,
}: OperatorProposalsTabProps) {
  const { t } = useTranslation("quills");
  const { viewer, permissions } = useTeamRuntime();
  const [status, setStatus] = useState<StatusFilter>("pending");
  const [targetType, setTargetType] = useState<TargetFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});

  const proposalsQuery = useOperatorProposals(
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
      <ProposalsFilterBar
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
