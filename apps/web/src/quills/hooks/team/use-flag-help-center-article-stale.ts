import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  flagHelpCenterArticleStale,
  type FlagHelpCenterArticleStaleRequest,
  type FlagHelpCenterArticleStaleResponse,
} from "../../api/team/flag-help-center-article-stale";
export function useFlagHelpCenterArticleStale(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    FlagHelpCenterArticleStaleResponse,
    PortalProblem,
    FlagHelpCenterArticleStaleRequest
  >({
    mutationFn: (input) => flagHelpCenterArticleStale(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listHelpCenterReviewQueue",
        ),
      });
    },
  });
}
