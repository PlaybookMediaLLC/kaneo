import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateWorkItemLink,
  type UpdateWorkItemLinkRequest,
  type UpdateWorkItemLinkResponse,
} from "../../api/team/update-work-item-link";
export function useUpdateWorkItemLink(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateWorkItemLinkResponse,
    PortalProblem,
    UpdateWorkItemLinkRequest
  >({
    mutationFn: (input) => updateWorkItemLink(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listWorkItemLinks",
        ),
      });
    },
  });
}
