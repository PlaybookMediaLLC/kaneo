import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import {
  quillsLinksSummaryKey,
  quillsOperationKey,
  taskCustomerContextKey,
} from "../../api/keys";
import {
  createWorkItemLink,
  type CreateWorkItemLinkRequest,
  type CreateWorkItemLinkResponse,
} from "../../api/team/create-work-item-link";
export function useCreateWorkItemLink(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateWorkItemLinkResponse,
    PortalProblem,
    CreateWorkItemLinkRequest
  >({
    mutationFn: (input) => createWorkItemLink(input),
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
