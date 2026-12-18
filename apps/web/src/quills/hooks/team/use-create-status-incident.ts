import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createStatusIncident,
  type CreateStatusIncidentRequest,
  type CreateStatusIncidentResponse,
} from "../../api/team/create-status-incident";
export function useCreateStatusIncident(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateStatusIncidentResponse,
    PortalProblem,
    CreateStatusIncidentRequest
  >({
    mutationFn: (input) => createStatusIncident(input),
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
