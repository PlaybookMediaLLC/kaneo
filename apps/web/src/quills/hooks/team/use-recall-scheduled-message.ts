import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  recallScheduledMessage,
  type RecallScheduledMessageRequest,
  type RecallScheduledMessageResponse,
} from "../../api/team/recall-scheduled-message";
const THREAD_OPERATIONS = [
  "listConversationMessages",
  "listTicketMessages",
  "getConversation",
  "listConversations",
  "getTicket",
  "listTickets",
  "listTicketActivity",
] as const;

export function useRecallScheduledMessage(viewer: Viewer) {
  const client = useQueryClient();
  return useMutation<
    RecallScheduledMessageResponse,
    PortalProblem,
    RecallScheduledMessageRequest
  >({
    mutationFn: recallScheduledMessage,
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
