import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listHelpCenterSearchSynonymsQuery,
  type ListHelpCenterSearchSynonymsRequest,
} from "../../api/team/list-help-center-search-synonyms";
export function useListHelpCenterSearchSynonyms(
  input: ListHelpCenterSearchSynonymsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listHelpCenterSearchSynonymsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
