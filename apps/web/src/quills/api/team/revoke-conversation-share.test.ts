import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { revokeConversationShare } from "./revoke-conversation-share";
import { revokeConversationShareFixture } from "./revoke-conversation-share.fixture";
describe("revokeConversationShare", () => {
  describeOperationContract({
    operationId: "revokeQuillsConversationShare",
    operation: revokeConversationShare,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
        shareId: "share-id_test_1",
      },
    },
    response: revokeConversationShareFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/shares/share-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
