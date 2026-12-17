import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  setCsatSettings,
  type SetCsatSettingsRequest,
  type SetCsatSettingsResponse,
} from "../../api/team/set-csat-settings";
export function useSetCsatSettings(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    SetCsatSettingsResponse,
    PortalProblem,
    SetCsatSettingsRequest
  >({
    mutationFn: (input) => setCsatSettings(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getCsatSettings",
        ),
      });
    },
  });
}
