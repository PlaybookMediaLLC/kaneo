import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  setHelpCenterArticleTranslationStatus,
  type SetHelpCenterArticleTranslationStatusRequest,
  type SetHelpCenterArticleTranslationStatusResponse,
} from "../../api/team/set-help-center-article-translation-status";
export function useSetHelpCenterArticleTranslationStatus(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    SetHelpCenterArticleTranslationStatusResponse,
    PortalProblem,
    SetHelpCenterArticleTranslationStatusRequest
  >({
    mutationFn: (input) => setHelpCenterArticleTranslationStatus(input),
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
