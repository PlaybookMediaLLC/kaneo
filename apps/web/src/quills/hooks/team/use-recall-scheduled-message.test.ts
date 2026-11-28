import { quillsOperationKey } from "../../api/keys";
import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { useRecallScheduledMessage } from "./use-recall-scheduled-message";
describe("useRecallScheduledMessage", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRecallScheduledMessage,
    operationId: "recallQuillsScheduledMessage",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: {
      recalled: true,
      changed: false,
      messageId: "message_id_test_1",
      conversationId: null,
      ticketId: null,
      content: "value",
      attachmentIds: [],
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
