import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteMessagingChannel,
  type DeleteMessagingChannelRequest,
  type DeleteMessagingChannelResponse,
} from "../../api/team/delete-messaging-channel";
export function useDeleteMessagingChannel(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteMessagingChannelResponse,
    PortalProblem,
    DeleteMessagingChannelRequest
  >({
    mutationFn: (input) => deleteMessagingChannel(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listMessagingChannels",
        ),
      });
    },
  });
}
