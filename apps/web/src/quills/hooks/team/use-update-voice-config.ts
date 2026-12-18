import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateVoiceConfig,
  type UpdateVoiceConfigRequest,
  type UpdateVoiceConfigResponse,
} from "../../api/team/update-voice-config";
export function useUpdateVoiceConfig(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateVoiceConfigResponse,
    PortalProblem,
    UpdateVoiceConfigRequest
  >({
    mutationFn: (input) => updateVoiceConfig(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getVoiceConfig",
        ),
      });
    },
  });
}
