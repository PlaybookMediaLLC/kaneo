import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteHelpCenterCategoryTranslation,
  type DeleteHelpCenterCategoryTranslationRequest,
  type DeleteHelpCenterCategoryTranslationResponse,
} from "../../api/team/delete-help-center-category-translation";
export function useDeleteHelpCenterCategoryTranslation(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteHelpCenterCategoryTranslationResponse,
    PortalProblem,
    DeleteHelpCenterCategoryTranslationRequest
  >({
    mutationFn: (input) => deleteHelpCenterCategoryTranslation(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listHelpCenterCategoryTranslations",
        ),
      });
    },
  });
}
