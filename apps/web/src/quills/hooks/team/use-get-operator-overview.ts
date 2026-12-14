import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getOperatorOverviewQuery,
  type GetOperatorOverviewRequest,
} from "../../api/team/get-operator-overview";
export function useGetOperatorOverview(
  input: GetOperatorOverviewRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getOperatorOverviewQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
