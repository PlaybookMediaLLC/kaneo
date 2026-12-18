import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteHelpCenterArticle,
  type DeleteHelpCenterArticleRequest,
  type DeleteHelpCenterArticleResponse,
} from "../../api/team/delete-help-center-article";
export function useDeleteHelpCenterArticle(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteHelpCenterArticleResponse,
    PortalProblem,
    DeleteHelpCenterArticleRequest
  >({
    mutationFn: (input) => deleteHelpCenterArticle(input),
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
            "listHelpCenterCategories",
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
