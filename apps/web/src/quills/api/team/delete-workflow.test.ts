import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteWorkflow } from "./delete-workflow";
import { deleteWorkflowFixture } from "./delete-workflow.fixture";
describe("deleteWorkflow", () => {
  describeOperationContract({
    operationId: "deleteQuillsWorkflow",
    operation: deleteWorkflow,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
    },
    response: deleteWorkflowFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/automation/workflows/workflow-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
