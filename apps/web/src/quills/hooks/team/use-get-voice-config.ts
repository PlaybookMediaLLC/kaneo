import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getVoiceConfigQuery,
  type GetVoiceConfigRequest,
} from "../../api/team/get-voice-config";
export function useGetVoiceConfig(
  input: GetVoiceConfigRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getVoiceConfigQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
