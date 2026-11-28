import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { recallScheduledMessage } from "./recall-scheduled-message";
describe("recallScheduledMessage", () => {
  describeOperationContract({
    operationId: "recallQuillsScheduledMessage",
    operation: recallScheduledMessage,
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
    method: "post",
    path: "/api/quills/workspace_test_1/conversation-messages/message-id_test_1/recall",
    statuses: [401, 403, 404, 409, 429],
  });
});
