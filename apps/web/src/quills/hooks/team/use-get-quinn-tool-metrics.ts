import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getQuinnToolMetricsQuery,
  type GetQuinnToolMetricsRequest,
} from "../../api/team/get-quinn-tool-metrics";
export function useGetQuinnToolMetrics(
  input: GetQuinnToolMetricsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getQuinnToolMetricsQuery(input, viewer),
    enabled: Boolean(
      input.param.workspaceId && input.query.from && input.query.to,
    ),
  });
}
