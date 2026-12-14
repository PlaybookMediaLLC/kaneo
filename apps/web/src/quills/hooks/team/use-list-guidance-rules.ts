import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listGuidanceRulesQuery,
  type ListGuidanceRulesRequest,
} from "../../api/team/list-guidance-rules";
export function useListGuidanceRules(
  input: ListGuidanceRulesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listGuidanceRulesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
