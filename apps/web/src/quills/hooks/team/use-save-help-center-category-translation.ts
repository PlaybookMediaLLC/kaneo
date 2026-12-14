import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  saveHelpCenterCategoryTranslation,
  type SaveHelpCenterCategoryTranslationRequest,
  type SaveHelpCenterCategoryTranslationResponse,
} from "../../api/team/save-help-center-category-translation";
export function useSaveHelpCenterCategoryTranslation(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    SaveHelpCenterCategoryTranslationResponse,
    PortalProblem,
    SaveHelpCenterCategoryTranslationRequest
  >({
    mutationFn: (input) => saveHelpCenterCategoryTranslation(input),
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
