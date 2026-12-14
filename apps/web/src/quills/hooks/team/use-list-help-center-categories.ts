import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listHelpCenterCategoriesQuery,
  type ListHelpCenterCategoriesRequest,
} from "../../api/team/list-help-center-categories";
export function useListHelpCenterCategories(
  input: ListHelpCenterCategoriesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listHelpCenterCategoriesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
