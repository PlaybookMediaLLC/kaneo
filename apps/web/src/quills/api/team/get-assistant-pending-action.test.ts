import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getAssistantPendingAction } from "./get-assistant-pending-action";
import { getAssistantPendingActionFixture } from "./get-assistant-pending-action.fixture";
describe("getAssistantPendingAction", () => {
  describeOperationContract({
    operationId: "getQuillsAssistantPendingAction",
    operation: getAssistantPendingAction,
    request: {
      param: { workspaceId: "workspace_test_1", actionId: "action-id_test_1" },
    },
    response: getAssistantPendingActionFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/pending-actions/action-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
