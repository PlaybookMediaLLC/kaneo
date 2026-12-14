import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listMessagingChannelsQuery,
  type ListMessagingChannelsRequest,
} from "../../api/team/list-messaging-channels";
export function useListMessagingChannels(
  input: ListMessagingChannelsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listMessagingChannelsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
