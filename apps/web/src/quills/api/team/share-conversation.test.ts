import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { shareConversation } from "./share-conversation";
import { shareConversationFixture } from "./share-conversation.fixture";
describe("shareConversation", () => {
  describeOperationContract({
    operationId: "shareQuillsConversation",
    operation: shareConversation,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
      json: {},
    },
    response: shareConversationFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/shares",
    statuses: [400, 401, 403, 404, 429],
  });
});
