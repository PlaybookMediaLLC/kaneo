import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getConversationAssistantActivity } from "./get-conversation-assistant-activity";
import { getConversationAssistantActivityFixture } from "./get-conversation-assistant-activity.fixture";
describe("getConversationAssistantActivity", () => {
  describeOperationContract({
    operationId: "getQuillsConversationAssistantActivity",
    operation: getConversationAssistantActivity,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    response: getConversationAssistantActivityFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/assistant-activity",
    statuses: [401, 403, 404, 409, 429],
  });
});
