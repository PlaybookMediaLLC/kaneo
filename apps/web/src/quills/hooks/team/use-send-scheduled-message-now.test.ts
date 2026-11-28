import { quillsOperationKey } from "../../api/keys";
import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { useSendScheduledMessageNow } from "./use-send-scheduled-message-now";
describe("useSendScheduledMessageNow", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSendScheduledMessageNow,
    operationId: "sendQuillsScheduledMessageNow",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: {
      released: false,
      messageId: "message_id_test_1",
      conversationId: null,
      ticketId: null,
    },
    viewer: { kind: "user", id: "user_test_1" },
    takesViewer: true,
    invalidates: [
      "listConversationMessages",
      "listTicketMessages",
      "getConversation",
      "listConversations",
      "getTicket",
      "listTickets",
      "listTicketActivity",
    ].map((operation) =>
      quillsOperationKey(
        "workspace_test_1",
        { kind: "user", id: "user_test_1" },
        "team",
        operation,
      ),
    ),
  });
});
