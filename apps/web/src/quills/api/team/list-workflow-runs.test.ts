import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listWorkflowRuns } from "./list-workflow-runs";
import { listWorkflowRunsFixture } from "./list-workflow-runs.fixture";
describe("listWorkflowRuns", () => {
  describeOperationContract({
    operationId: "listQuillsWorkflowRuns",
    operation: listWorkflowRuns,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
    },
    response: listWorkflowRunsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/automation/workflows/workflow-id_test_1/runs",
    statuses: [401, 403, 404, 429],
  });
});
