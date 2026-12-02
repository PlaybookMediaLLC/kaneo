import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getConversationMessageRawQuery,
  type GetConversationMessageRawRequest,
} from "../../api/team/get-conversation-message-raw";
export function useGetConversationMessageRaw(
  input: GetConversationMessageRawRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getConversationMessageRawQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.messageId),
  });
}
