import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createHelpCenterArticle,
  type CreateHelpCenterArticleRequest,
  type CreateHelpCenterArticleResponse,
} from "../../api/team/create-help-center-article";
export function useCreateHelpCenterArticle(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateHelpCenterArticleResponse,
    PortalProblem,
    CreateHelpCenterArticleRequest
  >({
    mutationFn: (input) => createHelpCenterArticle(input),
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
            "getSetupState",
          ),
        }),
      ]);
    },
  });
}
