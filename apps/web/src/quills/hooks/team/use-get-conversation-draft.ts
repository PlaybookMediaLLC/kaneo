import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getConversationDraftQuery,
  type GetConversationDraftRequest,
} from "../../api/team/get-conversation-draft";
export function useGetConversationDraft(
  input: GetConversationDraftRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getConversationDraftQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.conversationId),
  });
}
