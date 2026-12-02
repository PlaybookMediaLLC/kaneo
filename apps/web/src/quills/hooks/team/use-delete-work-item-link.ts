import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import {
  quillsLinksSummaryKey,
  quillsOperationKey,
  taskCustomerContextKey,
} from "../../api/keys";
import {
  deleteWorkItemLink,
  type DeleteWorkItemLinkRequest,
  type DeleteWorkItemLinkResponse,
} from "../../api/team/delete-work-item-link";
export function useDeleteWorkItemLink(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteWorkItemLinkResponse,
    PortalProblem,
    DeleteWorkItemLinkRequest
  >({
    mutationFn: (input) => deleteWorkItemLink(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listWorkItemLinks",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listPostTasks",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listLinks",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: taskCustomerContextKey(input.param.workspaceId),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsLinksSummaryKey(),
        }),
      ]);
    },
  });
}
