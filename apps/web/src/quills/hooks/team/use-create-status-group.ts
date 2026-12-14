import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createStatusGroup,
  type CreateStatusGroupRequest,
  type CreateStatusGroupResponse,
} from "../../api/team/create-status-group";
export function useCreateStatusGroup(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateStatusGroupResponse,
    PortalProblem,
    CreateStatusGroupRequest
  >({
    mutationFn: (input) => createStatusGroup(input),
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
