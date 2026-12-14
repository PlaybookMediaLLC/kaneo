import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getGuidanceRuleStatsQuery,
  type GetGuidanceRuleStatsRequest,
} from "../../api/team/get-guidance-rule-stats";
export function useGetGuidanceRuleStats(
  input: GetGuidanceRuleStatsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getGuidanceRuleStatsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
