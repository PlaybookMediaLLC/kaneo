import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { reorderWorkflows } from "./reorder-workflows";
import { reorderWorkflowsFixture } from "./reorder-workflows.fixture";
describe("reorderWorkflows", () => {
  describeOperationContract({
    operationId: "reorderQuillsWorkflows",
    operation: reorderWorkflows,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { workflowIds: [] },
    },
    response: reorderWorkflowsFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/automation/workflows/order",
    statuses: [401, 403, 404, 409, 429],
  });
});
