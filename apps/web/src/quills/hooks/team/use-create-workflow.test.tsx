import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createWorkflowFixture } from "../../api/team/create-workflow.fixture";
import { useCreateWorkflow } from "./use-create-workflow";
describe("useCreateWorkflow", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateWorkflow,
    operationId: "createQuillsWorkflow",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", triggerType: "conversation.status_changed" },
    },
    response: createWorkflowFixture.ok(),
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
    ],
  });
});
