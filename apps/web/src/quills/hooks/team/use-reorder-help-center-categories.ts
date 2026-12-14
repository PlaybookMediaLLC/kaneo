import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  reorderHelpCenterCategories,
  type ReorderHelpCenterCategoriesRequest,
  type ReorderHelpCenterCategoriesResponse,
} from "../../api/team/reorder-help-center-categories";
export function useReorderHelpCenterCategories(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReorderHelpCenterCategoriesResponse,
    PortalProblem,
    ReorderHelpCenterCategoriesRequest
  >({
    mutationFn: (input) => reorderHelpCenterCategories(input),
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
