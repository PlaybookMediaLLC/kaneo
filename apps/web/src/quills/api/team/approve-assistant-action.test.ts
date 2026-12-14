import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { approveAssistantAction } from "./approve-assistant-action";
import { approveAssistantActionFixture } from "./approve-assistant-action.fixture";
describe("approveAssistantAction", () => {
  describeOperationContract({
    operationId: "approveQuillsAssistantAction",
    operation: approveAssistantAction,
    request: {
      param: { workspaceId: "workspace_test_1", actionId: "action-id_test_1" },
    },
    response: approveAssistantActionFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/pending-actions/action-id_test_1/approve",
    statuses: [401, 403, 404, 409, 429],
  });
});
