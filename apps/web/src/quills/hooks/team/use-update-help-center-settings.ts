import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateHelpCenterSettings,
  type UpdateHelpCenterSettingsRequest,
  type UpdateHelpCenterSettingsResponse,
} from "../../api/team/update-help-center-settings";
export function useUpdateHelpCenterSettings(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateHelpCenterSettingsResponse,
    PortalProblem,
    UpdateHelpCenterSettingsRequest
  >({
    mutationFn: (input) => updateHelpCenterSettings(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getHelpCenterSettings",
        ),
      });
    },
  });
}
