import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getHelpCenterCategoryQuery,
  type GetHelpCenterCategoryRequest,
} from "../../api/team/get-help-center-category";
export function useGetHelpCenterCategory(
  input: GetHelpCenterCategoryRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getHelpCenterCategoryQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.categoryId),
  });
}
