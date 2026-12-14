import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createWorkflow } from "./create-workflow";
import { createWorkflowFixture } from "./create-workflow.fixture";
describe("createWorkflow", () => {
  describeOperationContract({
    operationId: "createQuillsWorkflow",
    operation: createWorkflow,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", triggerType: "conversation.status_changed" },
    },
    response: createWorkflowFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/automation/workflows",
    statuses: [401, 403, 404, 429],
  });
});
