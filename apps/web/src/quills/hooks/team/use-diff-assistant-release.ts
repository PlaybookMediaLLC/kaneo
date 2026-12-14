import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  diffAssistantReleaseQuery,
  type DiffAssistantReleaseRequest,
} from "../../api/team/diff-assistant-release";
export function useDiffAssistantRelease(
  input: DiffAssistantReleaseRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...diffAssistantReleaseQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.releaseId),
  });
}
