import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateStatusSettings,
  type UpdateStatusSettingsRequest,
  type UpdateStatusSettingsResponse,
} from "../../api/team/update-status-settings";
export function useUpdateStatusSettings(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateStatusSettingsResponse,
    PortalProblem,
    UpdateStatusSettingsRequest
  >({
    mutationFn: (input) => updateStatusSettings(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getStatusSettings",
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
