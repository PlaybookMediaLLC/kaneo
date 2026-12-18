import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { decideAssistantAction } from "./decide-assistant-action";
import { decideAssistantActionFixture } from "./decide-assistant-action.fixture";
describe("decideAssistantAction", () => {
  describeOperationContract({
    operationId: "decideQuillsAssistantAction",
    operation: decideAssistantAction,
    request: {
      param: { workspaceId: "workspace_test_1", actionId: "action-id_test_1" },
      json: { decision: "approve" },
    },
    response: decideAssistantActionFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/pending-actions/action-id_test_1/decision",
    statuses: [401, 403, 404, 409, 429],
  });
});
