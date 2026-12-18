import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { previewWorkflow } from "./preview-workflow";
import { previewWorkflowFixture } from "./preview-workflow.fixture";
describe("previewWorkflow", () => {
  describeOperationContract({
    operationId: "previewQuillsWorkflow",
    operation: previewWorkflow,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
      query: { conversationId: "conversation-id_test_1" },
    },
    response: previewWorkflowFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/automation/workflows/workflow-id_test_1/preview",
    statuses: [401, 403, 404, 429],
  });
});
