import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteStatusComponent,
  type DeleteStatusComponentRequest,
  type DeleteStatusComponentResponse,
} from "../../api/team/delete-status-component";
export function useDeleteStatusComponent(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteStatusComponentResponse,
    PortalProblem,
    DeleteStatusComponentRequest
  >({
    mutationFn: (input) => deleteStatusComponent(input),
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
