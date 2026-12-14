import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  upsertMessagingChannel,
  type UpsertMessagingChannelRequest,
  type UpsertMessagingChannelResponse,
} from "../../api/team/upsert-messaging-channel";
export function useUpsertMessagingChannel(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpsertMessagingChannelResponse,
    PortalProblem,
    UpsertMessagingChannelRequest
  >({
    mutationFn: (input) => upsertMessagingChannel(input),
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
