import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createHelpCenterCategory,
  type CreateHelpCenterCategoryRequest,
  type CreateHelpCenterCategoryResponse,
} from "../../api/team/create-help-center-category";
export function useCreateHelpCenterCategory(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateHelpCenterCategoryResponse,
    PortalProblem,
    CreateHelpCenterCategoryRequest
  >({
    mutationFn: (input) => createHelpCenterCategory(input),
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
