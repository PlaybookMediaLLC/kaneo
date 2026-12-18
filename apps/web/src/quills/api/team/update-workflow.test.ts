import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateWorkflow } from "./update-workflow";
import { updateWorkflowFixture } from "./update-workflow.fixture";
describe("updateWorkflow", () => {
  describeOperationContract({
    operationId: "updateQuillsWorkflow",
    operation: updateWorkflow,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
      json: {},
    },
    response: updateWorkflowFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/automation/workflows/workflow-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
