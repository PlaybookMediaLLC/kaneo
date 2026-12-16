import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { restoreWorkflowVersionFixture } from "../../api/team/restore-workflow-version.fixture";
import { useRestoreWorkflowVersion } from "./use-restore-workflow-version";
describe("useRestoreWorkflowVersion", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRestoreWorkflowVersion,
    operationId: "restoreQuillsWorkflowVersion",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
        versionId: "version-id_test_1",
      },
    },
    response: restoreWorkflowVersionFixture.ok(),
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
