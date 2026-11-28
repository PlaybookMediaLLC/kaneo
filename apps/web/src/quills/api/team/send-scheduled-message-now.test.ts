import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { sendScheduledMessageNow } from "./send-scheduled-message-now";
describe("sendScheduledMessageNow", () => {
  describeOperationContract({
    operationId: "sendQuillsScheduledMessageNow",
    operation: sendScheduledMessageNow,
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
    method: "post",
    path: "/api/quills/workspace_test_1/conversation-messages/message-id_test_1/send-now",
    statuses: [401, 403, 404, 409, 429],
  });
});
