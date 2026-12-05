import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listConversationSharesQuery,
  type ListConversationSharesRequest,
} from "../../api/team/list-conversation-shares";
export function useListConversationShares(
  input: ListConversationSharesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listConversationSharesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.conversationId),
  });
}
