import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createQaEvaluation,
  type CreateQaEvaluationRequest,
  type CreateQaEvaluationResponse,
} from "../../api/team/create-qa-evaluation";
export function useCreateQaEvaluation(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateQaEvaluationResponse,
    PortalProblem,
    CreateQaEvaluationRequest
  >({
    mutationFn: (input) => createQaEvaluation(input),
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
