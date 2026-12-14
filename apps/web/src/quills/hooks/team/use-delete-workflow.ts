import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteWorkflow,
  type DeleteWorkflowRequest,
  type DeleteWorkflowResponse,
} from "../../api/team/delete-workflow";
export function useDeleteWorkflow(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteWorkflowResponse,
    PortalProblem,
    DeleteWorkflowRequest
  >({
    mutationFn: (input) => deleteWorkflow(input),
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
      ]);
    },
  });
}
