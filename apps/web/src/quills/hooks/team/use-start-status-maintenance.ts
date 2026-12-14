import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  startStatusMaintenance,
  type StartStatusMaintenanceRequest,
  type StartStatusMaintenanceResponse,
} from "../../api/team/start-status-maintenance";
export function useStartStatusMaintenance(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    StartStatusMaintenanceResponse,
    PortalProblem,
    StartStatusMaintenanceRequest
  >({
    mutationFn: (input) => startStatusMaintenance(input),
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
