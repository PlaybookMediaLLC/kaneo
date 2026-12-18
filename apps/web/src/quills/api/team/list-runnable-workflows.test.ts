import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listRunnableWorkflows } from "./list-runnable-workflows";
import { listRunnableWorkflowsFixture } from "./list-runnable-workflows.fixture";
describe("listRunnableWorkflows", () => {
  describeOperationContract({
    operationId: "listQuillsRunnableWorkflows",
    operation: listRunnableWorkflows,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listRunnableWorkflowsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/automation/runnable-workflows",
    statuses: [401, 403, 429],
  });
});
