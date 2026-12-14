import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/upstream";
import type {
  OperatorProposalStatus,
  OperatorProposalTarget,
} from "./operator-api-types";
import {
  OPERATOR_PROPOSAL_STATUS_KEY,
  OPERATOR_PROPOSAL_TARGET_KEY,
} from "./operator-types";

export type ProposalStatusFilter = "all" | OperatorProposalStatus;
export type ProposalTargetFilter = "all" | OperatorProposalTarget;

const STATUS_FILTERS: readonly ProposalStatusFilter[] = [
  "pending",
  "applied",
  "rejected",
  "all",
];
const TARGET_FILTERS: readonly ProposalTargetFilter[] = [
  "all",
  "kb_article",
  "agent_skill",
  "assistant_guidance",
];

export interface OperatorProposalsFilterBarProps {
  status: ProposalStatusFilter;
  targetType: ProposalTargetFilter;
  onStatusChange: (status: ProposalStatusFilter) => void;
  onTargetChange: (target: ProposalTargetFilter) => void;
  onNewProposal: () => void;
}

export function OperatorProposalsFilterBar({
  status,
  targetType,
  onStatusChange,
  onTargetChange,
  onNewProposal,
}: OperatorProposalsFilterBarProps) {
  const { t } = useTranslation("quills");
  const statusItems = STATUS_FILTERS.map((value) => ({
    value,
    label: t(OPERATOR_PROPOSAL_STATUS_KEY[value]),
  }));
  const targetItems = TARGET_FILTERS.map((value) => ({
    value,
    label: t(OPERATOR_PROPOSAL_TARGET_KEY[value]),
  }));

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          items={statusItems}
          value={status}
          onValueChange={(value) => {
            if (value) onStatusChange(value as ProposalStatusFilter);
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
            if (value) onTargetChange(value as ProposalTargetFilter);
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
