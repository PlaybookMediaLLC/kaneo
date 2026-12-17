import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { bulkDeleteConversations } from "./bulk-delete-conversations";
import { bulkDeleteConversationsFixture } from "./bulk-delete-conversations.fixture";
describe("bulkDeleteConversations", () => {
  describeOperationContract({
    operationId: "bulkQuillsDeleteConversations",
    operation: bulkDeleteConversations,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { conversationIds: ["conversation_test_1"] },
    },
    response: bulkDeleteConversationsFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/conversations/bulk-delete",
    statuses: [401, 403, 404, 409, 429],
  });
});
