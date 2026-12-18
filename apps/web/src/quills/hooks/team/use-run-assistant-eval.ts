import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  runAssistantEval,
  type RunAssistantEvalRequest,
  type RunAssistantEvalResponse,
} from "../../api/team/run-assistant-eval";
export function useRunAssistantEval(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RunAssistantEvalResponse,
    PortalProblem,
    RunAssistantEvalRequest
  >({
    mutationFn: (input) => runAssistantEval(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listAssistantEvalRuns",
        ),
      });
    },
  });
}
