import { useMutation } from "@tanstack/react-query";
import type { PortalProblem } from "../../core/types";
import {
  createVoiceWebrtcToken,
  type CreateVoiceWebrtcTokenRequest,
  type CreateVoiceWebrtcTokenResponse,
} from "../../api/team/create-voice-webrtc-token";
// Generated with --invalidates none: the mutation changes no query that the app caches.
export function useCreateVoiceWebrtcToken() {
  return useMutation<
    CreateVoiceWebrtcTokenResponse,
    PortalProblem,
    CreateVoiceWebrtcTokenRequest
  >({ mutationFn: (input) => createVoiceWebrtcToken(input) });
}
