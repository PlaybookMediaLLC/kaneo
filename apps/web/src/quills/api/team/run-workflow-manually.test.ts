import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { runWorkflowManually } from "./run-workflow-manually";
import { runWorkflowManuallyFixture } from "./run-workflow-manually.fixture";
describe("runWorkflowManually", () => {
  describeOperationContract({
    operationId: "runQuillsWorkflowManually",
    operation: runWorkflowManually,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
      json: { conversationId: "conversation_id_test_1" },
    },
    response: runWorkflowManuallyFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/automation/workflows/workflow-id_test_1/run",
    statuses: [401, 403, 404, 409, 429],
  });
});
