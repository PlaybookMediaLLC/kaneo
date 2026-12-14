import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getAssistantReleaseQuery,
  type GetAssistantReleaseRequest,
} from "../../api/team/get-assistant-release";
export function useGetAssistantRelease(
  input: GetAssistantReleaseRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getAssistantReleaseQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.releaseId),
  });
}
