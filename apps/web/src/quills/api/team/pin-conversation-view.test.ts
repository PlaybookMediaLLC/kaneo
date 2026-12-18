import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { pinConversationView } from "./pin-conversation-view";
import { pinConversationViewFixture } from "./pin-conversation-view.fixture";
describe("pinConversationView", () => {
  describeOperationContract({
    operationId: "pinQuillsConversationView",
    operation: pinConversationView,
    request: {
      param: { workspaceId: "workspace_test_1", viewId: "view-id_test_1" },
    },
    response: pinConversationViewFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/conversation-views/view-id_test_1/pin",
    statuses: [401, 403, 404, 409, 429],
  });
});
