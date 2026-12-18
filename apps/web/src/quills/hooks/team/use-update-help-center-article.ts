import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateHelpCenterArticle,
  type UpdateHelpCenterArticleRequest,
  type UpdateHelpCenterArticleResponse,
} from "../../api/team/update-help-center-article";
export function useUpdateHelpCenterArticle(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateHelpCenterArticleResponse,
    PortalProblem,
    UpdateHelpCenterArticleRequest
  >({
    mutationFn: (input) => updateHelpCenterArticle(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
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
            "getSetupState",
          ),
        }),
      ]);
    },
  });
}
