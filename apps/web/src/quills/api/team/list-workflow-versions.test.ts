import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listWorkflowVersions } from "./list-workflow-versions";
import { listWorkflowVersionsFixture } from "./list-workflow-versions.fixture";
describe("listWorkflowVersions", () => {
  describeOperationContract({
    operationId: "listQuillsWorkflowVersions",
    operation: listWorkflowVersions,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
    },
    response: listWorkflowVersionsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/automation/workflows/workflow-id_test_1/versions",
    statuses: [401, 403, 404, 429],
  });
});
