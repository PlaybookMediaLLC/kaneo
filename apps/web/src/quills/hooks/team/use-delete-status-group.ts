import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteStatusGroup,
  type DeleteStatusGroupRequest,
  type DeleteStatusGroupResponse,
} from "../../api/team/delete-status-group";
export function useDeleteStatusGroup(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteStatusGroupResponse,
    PortalProblem,
    DeleteStatusGroupRequest
  >({
    mutationFn: (input) => deleteStatusGroup(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listStatusComponents",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getStatusSummary",
          ),
        }),
      ]);
    },
  });
}
