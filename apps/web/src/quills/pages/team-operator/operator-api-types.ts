import type { GetOperatorOverviewResponse } from "../../api/team/get-operator-overview";
import type { GetOperatorThreadResponse } from "../../api/team/get-operator-thread";
import type { ListOperatorProposalsResponse } from "../../api/team/list-operator-proposals";
import type { ListOperatorThreadsResponse } from "../../api/team/list-operator-threads";
import type { PostOperatorMessageResponse } from "../../api/team/post-operator-message";

export type OperatorOverviewResponse = GetOperatorOverviewResponse;
export type OperatorSpikeItem = OperatorOverviewResponse["spikes"][number];
export type OperatorPriorityItem =
  OperatorOverviewResponse["priorities"][number];

export type OperatorThreadItem = ListOperatorThreadsResponse["items"][number];
export type OperatorMessageItem = GetOperatorThreadResponse["messages"][number];
export type OperatorSuggestedProposal = NonNullable<
  PostOperatorMessageResponse["suggestedProposal"]
>;

export type OperatorProposalItem =
  ListOperatorProposalsResponse["items"][number];
export type OperatorProposalStatus = OperatorProposalItem["status"];
export type OperatorProposalTarget = OperatorProposalItem["targetType"];
export type OperatorProposalAction = OperatorProposalItem["action"];
export type OperatorProposalDiffEntry =
  OperatorProposalItem["diff"]["entries"][number];
