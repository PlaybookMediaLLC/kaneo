import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  fetchAssistantInboxCountsQuery,
  type FetchAssistantInboxCountsRequest,
} from "../../api/team/fetch-assistant-inbox-counts";
export function useFetchAssistantInboxCounts(
  input: FetchAssistantInboxCountsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...fetchAssistantInboxCountsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
