import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  retryConversationMessageSend,
  type RetryConversationMessageSendRequest,
  type RetryConversationMessageSendResponse,
} from "../../api/team/retry-conversation-message-send";
export function useRetryConversationMessageSend(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RetryConversationMessageSendResponse,
    PortalProblem,
    RetryConversationMessageSendRequest
  >({
    mutationFn: (input) => retryConversationMessageSend(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listConversationMessages",
        ),
      });
    },
  });
}
