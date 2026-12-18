import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateAssistantChannelMode,
  type UpdateAssistantChannelModeRequest,
  type UpdateAssistantChannelModeResponse,
} from "../../api/team/update-assistant-channel-mode";
export function useUpdateAssistantChannelMode(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateAssistantChannelModeResponse,
    PortalProblem,
    UpdateAssistantChannelModeRequest
  >({
    mutationFn: (input) => updateAssistantChannelMode(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getAssistantChannels",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getAssistantSettings",
          ),
        }),
      ]);
    },
  });
}
