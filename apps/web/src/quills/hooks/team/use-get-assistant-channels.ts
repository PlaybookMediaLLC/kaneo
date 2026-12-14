import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getAssistantChannelsQuery,
  type GetAssistantChannelsRequest,
} from "../../api/team/get-assistant-channels";
export function useGetAssistantChannels(
  input: GetAssistantChannelsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getAssistantChannelsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
