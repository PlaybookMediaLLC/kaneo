import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { restoreWorkflowVersion } from "./restore-workflow-version";
import { restoreWorkflowVersionFixture } from "./restore-workflow-version.fixture";
describe("restoreWorkflowVersion", () => {
  describeOperationContract({
    operationId: "restoreQuillsWorkflowVersion",
    operation: restoreWorkflowVersion,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
        versionId: "version-id_test_1",
      },
    },
    response: restoreWorkflowVersionFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/automation/workflows/workflow-id_test_1/versions/version-id_test_1/restore",
    statuses: [401, 403, 404, 409, 429],
  });
});
