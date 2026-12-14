import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listHelpCenterArticlesQuery,
  type ListHelpCenterArticlesRequest,
} from "../../api/team/list-help-center-articles";
export function useListHelpCenterArticles(
  input: ListHelpCenterArticlesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listHelpCenterArticlesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
