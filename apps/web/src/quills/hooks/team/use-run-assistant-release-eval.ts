import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  runAssistantReleaseEval,
  type RunAssistantReleaseEvalRequest,
  type RunAssistantReleaseEvalResponse,
} from "../../api/team/run-assistant-release-eval";
export function useRunAssistantReleaseEval(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RunAssistantReleaseEvalResponse,
    PortalProblem,
    RunAssistantReleaseEvalRequest
  >({
    mutationFn: (input) => runAssistantReleaseEval(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listAssistantReleases",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getAssistantRelease",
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
