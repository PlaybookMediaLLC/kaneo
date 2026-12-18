import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { pauseWorkflow } from "./pause-workflow";
import { pauseWorkflowFixture } from "./pause-workflow.fixture";
describe("pauseWorkflow", () => {
  describeOperationContract({
    operationId: "pauseQuillsWorkflow",
    operation: pauseWorkflow,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
    },
    response: pauseWorkflowFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/automation/workflows/workflow-id_test_1/pause",
    statuses: [401, 403, 404, 429],
  });
});
