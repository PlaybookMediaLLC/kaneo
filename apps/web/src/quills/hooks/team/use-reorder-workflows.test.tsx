import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { reorderWorkflowsFixture } from "../../api/team/reorder-workflows.fixture";
import { useReorderWorkflows } from "./use-reorder-workflows";
describe("useReorderWorkflows", () => {
  describeHookContract({
    kind: "mutation",
    hook: useReorderWorkflows,
    operationId: "reorderQuillsWorkflows",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { workflowIds: [] },
    },
    response: reorderWorkflowsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listWorkflows",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getWorkflow",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listWorkflowVersions",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listRunnableWorkflows",
      ),
    ],
  });
});
