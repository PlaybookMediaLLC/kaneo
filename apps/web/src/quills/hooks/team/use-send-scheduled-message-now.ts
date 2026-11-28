import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  sendScheduledMessageNow,
  type SendScheduledMessageNowRequest,
  type SendScheduledMessageNowResponse,
} from "../../api/team/send-scheduled-message-now";
const THREAD_OPERATIONS = [
  "listConversationMessages",
  "listTicketMessages",
  "getConversation",
  "listConversations",
  "getTicket",
  "listTickets",
  "listTicketActivity",
] as const;

export function useSendScheduledMessageNow(viewer: Viewer) {
  const client = useQueryClient();
  return useMutation<
    SendScheduledMessageNowResponse,
    PortalProblem,
    SendScheduledMessageNowRequest
  >({
    mutationFn: sendScheduledMessageNow,
    onSuccess: async (_data, input) => {
      await Promise.all(
        THREAD_OPERATIONS.map((operation) =>
          client.invalidateQueries({
            queryKey: quillsOperationKey(
              input.param.workspaceId,
              viewer,
              "team",
              operation,
            ),
          }),
        ),
      );
    },
  });
}
