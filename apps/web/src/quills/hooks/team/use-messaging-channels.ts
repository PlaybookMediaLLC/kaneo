import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteMessagingChannel,
  listMessagingChannelsQuery,
  upsertMessagingChannel,
  type DeleteMessagingChannelRequest,
  type DeleteMessagingChannelResponse,
  type ListMessagingChannelsRequest,
  type UpsertMessagingChannelRequest,
  type UpsertMessagingChannelResponse,
} from "../../api/team/messaging-channels";
import type { PortalProblem, Viewer } from "../../core/types";

export function useListMessagingChannels(
  input: ListMessagingChannelsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listMessagingChannelsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

function invalidateMessagingChannels(
  queryClient: ReturnType<typeof useQueryClient>,
  workspaceId: string,
  viewer: Viewer,
) {
  return queryClient.invalidateQueries({
    queryKey: quillsOperationKey(
      workspaceId,
      viewer,
      "team",
      "listMessagingChannels",
    ),
  });
}

export function useUpsertMessagingChannel(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpsertMessagingChannelResponse,
    PortalProblem,
    UpsertMessagingChannelRequest
  >({
    mutationFn: (input) => upsertMessagingChannel(input),
    onSuccess: async (_data, input) => {
      await invalidateMessagingChannels(
        queryClient,
        input.param.workspaceId,
        viewer,
      );
    },
  });
}

export function useDeleteMessagingChannel(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteMessagingChannelResponse,
    PortalProblem,
    DeleteMessagingChannelRequest
  >({
    mutationFn: (input) => deleteMessagingChannel(input),
    onSuccess: async (_data, input) => {
      await invalidateMessagingChannels(
        queryClient,
        input.param.workspaceId,
        viewer,
      );
    },
  });
}
