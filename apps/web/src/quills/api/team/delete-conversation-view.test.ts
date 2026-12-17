import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteConversationView } from "./delete-conversation-view";
import { deleteConversationViewFixture } from "./delete-conversation-view.fixture";
describe("deleteConversationView", () => {
  describeOperationContract({
    operationId: "deleteQuillsConversationView",
    operation: deleteConversationView,
    request: {
      param: { workspaceId: "workspace_test_1", viewId: "view-id_test_1" },
    },
    response: deleteConversationViewFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/conversation-views/view-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
