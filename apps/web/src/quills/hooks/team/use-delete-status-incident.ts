import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteStatusIncident,
  type DeleteStatusIncidentRequest,
  type DeleteStatusIncidentResponse,
} from "../../api/team/delete-status-incident";
export function useDeleteStatusIncident(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteStatusIncidentResponse,
    PortalProblem,
    DeleteStatusIncidentRequest
  >({
    mutationFn: (input) => deleteStatusIncident(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listStatusIncidents",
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
            "listStatusComponents",
          ),
        }),
      ]);
    },
  });
}
