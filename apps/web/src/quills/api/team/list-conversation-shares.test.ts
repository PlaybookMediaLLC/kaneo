import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listConversationShares } from "./list-conversation-shares";
import { listConversationSharesFixture } from "./list-conversation-shares.fixture";
describe("listConversationShares", () => {
  describeOperationContract({
    operationId: "listQuillsConversationShares",
    operation: listConversationShares,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    response: listConversationSharesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/shares",
    statuses: [401, 403, 404, 429],
  });
});
