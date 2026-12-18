import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateWorkflowFixture } from "../../api/team/update-workflow.fixture";
import { useUpdateWorkflow } from "./use-update-workflow";
describe("useUpdateWorkflow", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateWorkflow,
    operationId: "updateQuillsWorkflow",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
      json: {},
    },
    response: updateWorkflowFixture.ok(),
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
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "previewWorkflow",
      ),
    ],
  });
});
