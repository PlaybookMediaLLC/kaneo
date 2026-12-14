import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listConversationAssistantDraftsQuery,
  type ListConversationAssistantDraftsRequest,
} from "../../api/team/list-conversation-assistant-drafts";
export function useListConversationAssistantDrafts(
  input: ListConversationAssistantDraftsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listConversationAssistantDraftsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.conversationId),
  });
}
