import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  restoreHelpCenterCategory,
  type RestoreHelpCenterCategoryRequest,
  type RestoreHelpCenterCategoryResponse,
} from "../../api/team/restore-help-center-category";
export function useRestoreHelpCenterCategory(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RestoreHelpCenterCategoryResponse,
    PortalProblem,
    RestoreHelpCenterCategoryRequest
  >({
    mutationFn: (input) => restoreHelpCenterCategory(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listHelpCenterCategories",
        ),
      });
    },
  });
}
