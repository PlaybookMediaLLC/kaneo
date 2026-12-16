import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  reorderWorkflows,
  type ReorderWorkflowsRequest,
  type ReorderWorkflowsResponse,
} from "../../api/team/reorder-workflows";
export function useReorderWorkflows(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReorderWorkflowsResponse,
    PortalProblem,
    ReorderWorkflowsRequest
  >({
    mutationFn: (input) => reorderWorkflows(input),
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
