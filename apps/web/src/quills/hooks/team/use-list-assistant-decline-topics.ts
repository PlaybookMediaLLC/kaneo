import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listAssistantDeclineTopicsQuery,
  type ListAssistantDeclineTopicsRequest,
} from "../../api/team/list-assistant-decline-topics";
export function useListAssistantDeclineTopics(
  input: ListAssistantDeclineTopicsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listAssistantDeclineTopicsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
