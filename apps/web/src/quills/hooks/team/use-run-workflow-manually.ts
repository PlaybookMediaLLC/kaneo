import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  runWorkflowManually,
  type RunWorkflowManuallyRequest,
  type RunWorkflowManuallyResponse,
} from "../../api/team/run-workflow-manually";
export function useRunWorkflowManually(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RunWorkflowManuallyResponse,
    PortalProblem,
    RunWorkflowManuallyRequest
  >({
    mutationFn: (input) => runWorkflowManually(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getConversation",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listConversations",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listWorkflowRuns",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getWorkflowEffectiveness",
          ),
        }),
      ]);
    },
  });
}
