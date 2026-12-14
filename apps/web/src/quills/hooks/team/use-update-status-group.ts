import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateStatusGroup,
  type UpdateStatusGroupRequest,
  type UpdateStatusGroupResponse,
} from "../../api/team/update-status-group";
export function useUpdateStatusGroup(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateStatusGroupResponse,
    PortalProblem,
    UpdateStatusGroupRequest
  >({
    mutationFn: (input) => updateStatusGroup(input),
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
