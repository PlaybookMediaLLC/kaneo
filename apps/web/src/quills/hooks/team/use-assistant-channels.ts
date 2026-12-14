import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  listAssistantChannelsQuery,
  updateAssistantChannelMode,
  type ListAssistantChannelsRequest,
  type UpdateAssistantChannelModeRequest,
  type UpdateAssistantChannelModeResponse,
} from "../../api/team/assistant-channels";
import type { PortalProblem, Viewer } from "../../core/types";

export function useListAssistantChannels(
  input: ListAssistantChannelsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listAssistantChannelsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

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
            "listAssistantChannels",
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
