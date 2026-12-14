import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listHelpCenterArticlePerformanceQuery,
  type ListHelpCenterArticlePerformanceRequest,
} from "../../api/team/list-help-center-article-performance";
export function useListHelpCenterArticlePerformance(
  input: ListHelpCenterArticlePerformanceRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listHelpCenterArticlePerformanceQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
