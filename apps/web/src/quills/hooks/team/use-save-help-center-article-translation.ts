import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  saveHelpCenterArticleTranslation,
  type SaveHelpCenterArticleTranslationRequest,
  type SaveHelpCenterArticleTranslationResponse,
} from "../../api/team/save-help-center-article-translation";
export function useSaveHelpCenterArticleTranslation(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    SaveHelpCenterArticleTranslationResponse,
    PortalProblem,
    SaveHelpCenterArticleTranslationRequest
  >({
    mutationFn: (input) => saveHelpCenterArticleTranslation(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listHelpCenterArticleTranslations",
        ),
      });
    },
  });
}
