import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { unpinConversationView } from "./unpin-conversation-view";
import { unpinConversationViewFixture } from "./unpin-conversation-view.fixture";
describe("unpinConversationView", () => {
  describeOperationContract({
    operationId: "unpinQuillsConversationView",
    operation: unpinConversationView,
    request: {
      param: { workspaceId: "workspace_test_1", viewId: "view-id_test_1" },
    },
    response: unpinConversationViewFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/conversation-views/view-id_test_1/pin",
    statuses: [401, 403, 404, 409, 429],
  });
});
