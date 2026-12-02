import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { retryConversationMessageSend } from "./retry-conversation-message-send";
import { retryConversationMessageSendFixture } from "./retry-conversation-message-send.fixture";
describe("retryConversationMessageSend", () => {
  describeOperationContract({
    operationId: "retryQuillsConversationMessageSend",
    operation: retryConversationMessageSend,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: retryConversationMessageSendFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/messages/message-id_test_1/retry",
    statuses: [400, 401, 403, 404, 429],
  });
});
