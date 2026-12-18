import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  handoffVoiceSession,
  type HandoffVoiceSessionRequest,
  type HandoffVoiceSessionResponse,
} from "../../api/team/handoff-voice-session";
export function useHandoffVoiceSession(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    HandoffVoiceSessionResponse,
    PortalProblem,
    HandoffVoiceSessionRequest
  >({
    mutationFn: (input) => handoffVoiceSession(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listVoiceSessions",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getVoiceSession",
          ),
        }),
      ]);
    },
  });
}
