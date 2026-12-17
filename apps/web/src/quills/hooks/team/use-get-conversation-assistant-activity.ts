import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getConversationAssistantActivityQuery,
  type GetConversationAssistantActivityRequest,
} from "../../api/team/get-conversation-assistant-activity";
export function useGetConversationAssistantActivity(
  input: GetConversationAssistantActivityRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getConversationAssistantActivityQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.conversationId),
  });
}
