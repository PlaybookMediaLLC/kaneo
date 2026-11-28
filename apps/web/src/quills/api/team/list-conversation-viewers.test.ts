import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listConversationViewers } from "./list-conversation-viewers";
describe("listConversationViewers", () => {
  describeOperationContract({
    operationId: "listQuillsConversationViewers",
    operation: listConversationViewers,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    response: { viewers: [] },
    method: "get",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/presence",
    statuses: [401, 403, 404, 409, 429],
  });
});
