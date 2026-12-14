import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getHelpCenterSearchInsightsQuery,
  type GetHelpCenterSearchInsightsRequest,
} from "../../api/team/get-help-center-search-insights";
export function useGetHelpCenterSearchInsights(
  input: GetHelpCenterSearchInsightsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getHelpCenterSearchInsightsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
