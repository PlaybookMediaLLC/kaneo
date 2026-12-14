import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getStatusSummaryQuery,
  type GetStatusSummaryRequest,
} from "../../api/team/get-status-summary";
export function useGetStatusSummary(
  input: GetStatusSummaryRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getStatusSummaryQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
