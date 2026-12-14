import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listOperatorProposalsQuery,
  type ListOperatorProposalsRequest,
} from "../../api/team/list-operator-proposals";
export function useListOperatorProposals(
  input: ListOperatorProposalsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listOperatorProposalsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
