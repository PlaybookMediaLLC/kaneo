import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getCopilotUsageMetricsQuery,
  type GetCopilotUsageMetricsRequest,
} from "../../api/team/get-copilot-usage-metrics";
export function useGetCopilotUsageMetrics(
  input: GetCopilotUsageMetricsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getCopilotUsageMetricsQuery(input, viewer),
    enabled: Boolean(
      input.param.workspaceId && input.query.from && input.query.to,
    ),
  });
}
