import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateConversationMessage } from "./update-conversation-message";
import { updateConversationMessageFixture } from "./update-conversation-message.fixture";
describe("updateConversationMessage", () => {
  describeOperationContract({
    operationId: "updateQuillsConversationMessage",
    operation: updateConversationMessage,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
      json: { content: "value" },
    },
    response: updateConversationMessageFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/conversation-messages/message-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
