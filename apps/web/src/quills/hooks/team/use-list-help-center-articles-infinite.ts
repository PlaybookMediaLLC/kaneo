import { useInfiniteQuery } from "@tanstack/react-query";
import {
  listHelpCenterArticlesInfiniteQuery,
  type ListHelpCenterArticlesRequest,
} from "../../api/team/list-help-center-articles";
import type { Viewer } from "../../core/types";

export function useListHelpCenterArticlesInfinite(
  input: ListHelpCenterArticlesRequest,
  viewer: Viewer,
) {
  return useInfiniteQuery({
    ...listHelpCenterArticlesInfiniteQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
