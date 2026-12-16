import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  pauseWorkflow,
  type PauseWorkflowRequest,
  type PauseWorkflowResponse,
} from "../../api/team/pause-workflow";
export function usePauseWorkflow(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    PauseWorkflowResponse,
    PortalProblem,
    PauseWorkflowRequest
  >({
    mutationFn: (input) => pauseWorkflow(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listWorkflows",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getWorkflow",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listWorkflowVersions",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listRunnableWorkflows",
          ),
        }),
      ]);
    },
  });
}
