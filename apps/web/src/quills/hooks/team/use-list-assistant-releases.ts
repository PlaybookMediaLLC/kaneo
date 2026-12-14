import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listAssistantReleasesQuery,
  type ListAssistantReleasesRequest,
} from "../../api/team/list-assistant-releases";
export function useListAssistantReleases(
  input: ListAssistantReleasesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listAssistantReleasesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
