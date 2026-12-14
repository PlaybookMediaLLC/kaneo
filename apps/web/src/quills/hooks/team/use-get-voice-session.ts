import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getVoiceSessionQuery,
  type GetVoiceSessionRequest,
} from "../../api/team/get-voice-session";
export function useGetVoiceSession(
  input: GetVoiceSessionRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getVoiceSessionQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.sessionId),
  });
}
