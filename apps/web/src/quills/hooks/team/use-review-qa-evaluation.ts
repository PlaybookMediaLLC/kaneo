import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  reviewQaEvaluation,
  type ReviewQaEvaluationRequest,
  type ReviewQaEvaluationResponse,
} from "../../api/team/review-qa-evaluation";
export function useReviewQaEvaluation(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReviewQaEvaluationResponse,
    PortalProblem,
    ReviewQaEvaluationRequest
  >({
    mutationFn: (input) => reviewQaEvaluation(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listQaEvaluations",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getQaMetrics",
          ),
        }),
      ]);
    },
  });
}
