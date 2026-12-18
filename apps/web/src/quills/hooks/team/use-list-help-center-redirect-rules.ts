import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listHelpCenterRedirectRulesQuery,
  type ListHelpCenterRedirectRulesRequest,
} from "../../api/team/list-help-center-redirect-rules";
export function useListHelpCenterRedirectRules(
  input: ListHelpCenterRedirectRulesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listHelpCenterRedirectRulesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
