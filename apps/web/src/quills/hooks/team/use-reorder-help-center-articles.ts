import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  reorderHelpCenterArticles,
  type ReorderHelpCenterArticlesRequest,
  type ReorderHelpCenterArticlesResponse,
} from "../../api/team/reorder-help-center-articles";
export function useReorderHelpCenterArticles(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReorderHelpCenterArticlesResponse,
    PortalProblem,
    ReorderHelpCenterArticlesRequest
  >({
    mutationFn: (input) => reorderHelpCenterArticles(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listHelpCenterArticles",
        ),
      });
    },
  });
}
