import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { starConversation } from "./star-conversation";
import { starConversationFixture } from "./star-conversation.fixture";
describe("starConversation", () => {
  describeOperationContract({
    operationId: "starQuillsConversation",
    operation: starConversation,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
      json: { starred: false },
    },
    response: starConversationFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/star",
    statuses: [401, 403, 404, 429],
  });
});
