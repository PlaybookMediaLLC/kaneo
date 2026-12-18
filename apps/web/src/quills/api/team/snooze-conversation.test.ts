import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { snoozeConversation } from "./snooze-conversation";
import { snoozeConversationFixture } from "./snooze-conversation.fixture";
describe("snoozeConversation", () => {
  describeOperationContract({
    operationId: "snoozeQuillsConversation",
    operation: snoozeConversation,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
      json: { until: null },
    },
    response: snoozeConversationFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/snooze",
    statuses: [401, 403, 404, 409, 429],
  });
});
