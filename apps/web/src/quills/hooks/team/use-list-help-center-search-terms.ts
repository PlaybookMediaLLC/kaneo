import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listHelpCenterSearchTermsQuery,
  type ListHelpCenterSearchTermsRequest,
} from "../../api/team/list-help-center-search-terms";
export function useListHelpCenterSearchTerms(
  input: ListHelpCenterSearchTermsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listHelpCenterSearchTermsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
