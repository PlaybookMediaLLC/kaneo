import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { publishWorkflow } from "./publish-workflow";
import { publishWorkflowFixture } from "./publish-workflow.fixture";
describe("publishWorkflow", () => {
  describeOperationContract({
    operationId: "publishQuillsWorkflow",
    operation: publishWorkflow,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
    },
    response: publishWorkflowFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/automation/workflows/workflow-id_test_1/publish",
    statuses: [401, 403, 404, 409, 429],
  });
});
