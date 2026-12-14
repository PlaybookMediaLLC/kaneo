import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  createVoiceWebrtcToken,
  getVoiceConfigQuery,
  getVoiceSessionQuery,
  handoffVoiceSession,
  listVoiceSessionsQuery,
  updateVoiceConfig,
  type CreateVoiceWebrtcTokenRequest,
  type CreateVoiceWebrtcTokenResponse,
  type GetVoiceConfigRequest,
  type GetVoiceSessionRequest,
  type HandoffVoiceSessionRequest,
  type HandoffVoiceSessionResponse,
  type ListVoiceSessionsRequest,
  type UpdateVoiceConfigRequest,
  type UpdateVoiceConfigResponse,
} from "../../api/team/voice-channel";
import type { PortalProblem, Viewer } from "../../core/types";

export function useGetVoiceConfig(
  input: GetVoiceConfigRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getVoiceConfigQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useUpdateVoiceConfig(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateVoiceConfigResponse,
    PortalProblem,
    UpdateVoiceConfigRequest
  >({
    mutationFn: (input) => updateVoiceConfig(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getVoiceConfig",
        ),
      });
    },
  });
}

export function useListVoiceSessions(
  input: ListVoiceSessionsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listVoiceSessionsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useGetVoiceSession(
  input: GetVoiceSessionRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getVoiceSessionQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.sessionId),
  });
}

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

export function useCreateVoiceWebrtcToken() {
  return useMutation<
    CreateVoiceWebrtcTokenResponse,
    PortalProblem,
    CreateVoiceWebrtcTokenRequest
  >({
    mutationFn: (input) => createVoiceWebrtcToken(input),
  });
}
