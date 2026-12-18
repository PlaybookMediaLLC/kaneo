import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateConversationView } from "./update-conversation-view";
import { updateConversationViewFixture } from "./update-conversation-view.fixture";
describe("updateConversationView", () => {
  describeOperationContract({
    operationId: "updateQuillsConversationView",
    operation: updateConversationView,
    request: {
      param: { workspaceId: "workspace_test_1", viewId: "view-id_test_1" },
      json: {},
    },
    response: updateConversationViewFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/conversation-views/view-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
