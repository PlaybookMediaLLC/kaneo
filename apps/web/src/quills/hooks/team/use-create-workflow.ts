import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createWorkflow,
  type CreateWorkflowRequest,
  type CreateWorkflowResponse,
} from "../../api/team/create-workflow";
export function useCreateWorkflow(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateWorkflowResponse,
    PortalProblem,
    CreateWorkflowRequest
  >({
    mutationFn: (input) => createWorkflow(input),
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
