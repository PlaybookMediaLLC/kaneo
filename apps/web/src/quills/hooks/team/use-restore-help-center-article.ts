import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  restoreHelpCenterArticle,
  type RestoreHelpCenterArticleRequest,
  type RestoreHelpCenterArticleResponse,
} from "../../api/team/restore-help-center-article";
export function useRestoreHelpCenterArticle(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RestoreHelpCenterArticleResponse,
    PortalProblem,
    RestoreHelpCenterArticleRequest
  >({
    mutationFn: (input) => restoreHelpCenterArticle(input),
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
      ]);
    },
  });
}
