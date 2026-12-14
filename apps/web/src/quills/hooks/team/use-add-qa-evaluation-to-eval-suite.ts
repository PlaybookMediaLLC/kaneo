import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  addQaEvaluationToEvalSuite,
  type AddQaEvaluationToEvalSuiteRequest,
  type AddQaEvaluationToEvalSuiteResponse,
} from "../../api/team/add-qa-evaluation-to-eval-suite";
export function useAddQaEvaluationToEvalSuite(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    AddQaEvaluationToEvalSuiteResponse,
    PortalProblem,
    AddQaEvaluationToEvalSuiteRequest
  >({
    mutationFn: (input) => addQaEvaluationToEvalSuite(input),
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
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listAssistantEvalRuns",
          ),
        }),
      ]);
    },
  });
}
