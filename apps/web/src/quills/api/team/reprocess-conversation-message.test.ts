import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { reprocessConversationMessage } from "./reprocess-conversation-message";
import { reprocessConversationMessageFixture } from "./reprocess-conversation-message.fixture";
describe("reprocessConversationMessage", () => {
  describeOperationContract({
    operationId: "reprocessQuillsConversationMessage",
    operation: reprocessConversationMessage,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: reprocessConversationMessageFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/conversation-messages/message-id_test_1/reprocess",
    statuses: [401, 403, 404, 409, 429],
  });
});
