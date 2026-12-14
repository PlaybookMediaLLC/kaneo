import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getQaMetricsQuery,
  type GetQaMetricsRequest,
} from "../../api/team/get-qa-metrics";
export function useGetQaMetrics(input: GetQaMetricsRequest, viewer: Viewer) {
  return useQuery({
    ...getQaMetricsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
