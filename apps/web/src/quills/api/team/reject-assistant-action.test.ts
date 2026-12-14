import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { rejectAssistantAction } from "./reject-assistant-action";
import { rejectAssistantActionFixture } from "./reject-assistant-action.fixture";
describe("rejectAssistantAction", () => {
  describeOperationContract({
    operationId: "rejectQuillsAssistantAction",
    operation: rejectAssistantAction,
    request: {
      param: { workspaceId: "workspace_test_1", actionId: "action-id_test_1" },
    },
    response: rejectAssistantActionFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/pending-actions/action-id_test_1/reject",
    statuses: [401, 403, 404, 409, 429],
  });
});
