import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  requestArticleTranslation,
  type RequestArticleTranslationRequest,
  type RequestArticleTranslationResponse,
} from "../../api/team/request-article-translation";
export function useRequestArticleTranslation(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RequestArticleTranslationResponse,
    PortalProblem,
    RequestArticleTranslationRequest
  >({
    mutationFn: (input) => requestArticleTranslation(input),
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
