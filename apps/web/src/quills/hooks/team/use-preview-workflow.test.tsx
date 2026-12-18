import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { previewWorkflowFixture } from "../../api/team/preview-workflow.fixture";
import { usePreviewWorkflow } from "./use-preview-workflow";
describe("usePreviewWorkflow", () => {
  describeHookContract({
    kind: "query",
    hook: usePreviewWorkflow,
    operationId: "previewQuillsWorkflow",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
      query: { conversationId: "conversation-id_test_1" },
    },
    emptyRequest: {
      param: { workspaceId: "", workflowId: "workflow-id_test_1" },
      query: { conversationId: "conversation-id_test_1" },
    },
    response: previewWorkflowFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
