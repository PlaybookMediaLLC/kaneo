import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  markConversationUnreadFromMessage,
  type MarkConversationUnreadFromMessageRequest,
  type MarkConversationUnreadFromMessageResponse,
} from "../../api/team/mark-conversation-unread-from-message";
export function useMarkConversationUnreadFromMessage(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    MarkConversationUnreadFromMessageResponse,
    PortalProblem,
    MarkConversationUnreadFromMessageRequest
  >({
    mutationFn: (input) => markConversationUnreadFromMessage(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getConversation",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listConversations",
          ),
        }),
      ]);
    },
  });
}
