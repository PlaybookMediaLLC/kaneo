import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateHelpCenterCategory,
  type UpdateHelpCenterCategoryRequest,
  type UpdateHelpCenterCategoryResponse,
} from "../../api/team/update-help-center-category";
export function useUpdateHelpCenterCategory(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateHelpCenterCategoryResponse,
    PortalProblem,
    UpdateHelpCenterCategoryRequest
  >({
    mutationFn: (input) => updateHelpCenterCategory(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listHelpCenterCategories",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getHelpCenterCategory",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listHelpCenterArticles",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getHelpCenterArticle",
          ),
        }),
      ]);
    },
  });
}
