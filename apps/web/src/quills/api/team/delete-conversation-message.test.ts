import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteConversationMessage } from "./delete-conversation-message";
import { deleteConversationMessageFixture } from "./delete-conversation-message.fixture";
describe("deleteConversationMessage", () => {
  describeOperationContract({
    operationId: "deleteQuillsConversationMessage",
    operation: deleteConversationMessage,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: deleteConversationMessageFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/conversation-messages/message-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
