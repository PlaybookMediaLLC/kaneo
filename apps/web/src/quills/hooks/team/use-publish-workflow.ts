import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  publishWorkflow,
  type PublishWorkflowRequest,
  type PublishWorkflowResponse,
} from "../../api/team/publish-workflow";
export function usePublishWorkflow(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    PublishWorkflowResponse,
    PortalProblem,
    PublishWorkflowRequest
  >({
    mutationFn: (input) => publishWorkflow(input),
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
