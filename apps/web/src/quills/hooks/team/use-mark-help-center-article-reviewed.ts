import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  markHelpCenterArticleReviewed,
  type MarkHelpCenterArticleReviewedRequest,
  type MarkHelpCenterArticleReviewedResponse,
} from "../../api/team/mark-help-center-article-reviewed";
export function useMarkHelpCenterArticleReviewed(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    MarkHelpCenterArticleReviewedResponse,
    PortalProblem,
    MarkHelpCenterArticleReviewedRequest
  >({
    mutationFn: (input) => markHelpCenterArticleReviewed(input),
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
