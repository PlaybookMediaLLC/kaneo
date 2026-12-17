import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { bulkUpdateConversations } from "./bulk-update-conversations";
import { bulkUpdateConversationsFixture } from "./bulk-update-conversations.fixture";
describe("bulkUpdateConversations", () => {
  describeOperationContract({
    operationId: "bulkQuillsUpdateConversations",
    operation: bulkUpdateConversations,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        conversationIds: ["conversation_test_1"],
        action: { type: "assign", assigneePrincipalId: "me" },
      },
    },
    response: bulkUpdateConversationsFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/conversations/bulk",
    statuses: [401, 403, 404, 409, 429],
  });
});
