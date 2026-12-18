import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getWorkflow } from "./get-workflow";
import { getWorkflowFixture } from "./get-workflow.fixture";
describe("getWorkflow", () => {
  describeOperationContract({
    operationId: "getQuillsWorkflow",
    operation: getWorkflow,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
    },
    response: getWorkflowFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/automation/workflows/workflow-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
