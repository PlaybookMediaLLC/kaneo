import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteHelpCenterCategory,
  type DeleteHelpCenterCategoryRequest,
  type DeleteHelpCenterCategoryResponse,
} from "../../api/team/delete-help-center-category";
export function useDeleteHelpCenterCategory(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteHelpCenterCategoryResponse,
    PortalProblem,
    DeleteHelpCenterCategoryRequest
  >({
    mutationFn: (input) => deleteHelpCenterCategory(input),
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
            "listHelpCenterArticles",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listHelpCenterRedirectRules",
          ),
        }),
      ]);
    },
  });
}
