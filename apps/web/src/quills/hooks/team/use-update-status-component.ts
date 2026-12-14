import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateStatusComponent,
  type UpdateStatusComponentRequest,
  type UpdateStatusComponentResponse,
} from "../../api/team/update-status-component";
export function useUpdateStatusComponent(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateStatusComponentResponse,
    PortalProblem,
    UpdateStatusComponentRequest
  >({
    mutationFn: (input) => updateStatusComponent(input),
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
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getStatusUptime",
          ),
        }),
      ]);
    },
  });
}
