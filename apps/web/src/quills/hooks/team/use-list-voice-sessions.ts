import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listVoiceSessionsQuery,
  type ListVoiceSessionsRequest,
} from "../../api/team/list-voice-sessions";
export function useListVoiceSessions(
  input: ListVoiceSessionsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listVoiceSessionsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
