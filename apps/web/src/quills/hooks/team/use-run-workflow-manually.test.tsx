import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { runWorkflowManuallyFixture } from "../../api/team/run-workflow-manually.fixture";
import { useRunWorkflowManually } from "./use-run-workflow-manually";
describe("useRunWorkflowManually", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRunWorkflowManually,
    operationId: "runQuillsWorkflowManually",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        workflowId: "workflow-id_test_1",
      },
      json: { conversationId: "conversation_id_test_1" },
    },
    response: runWorkflowManuallyFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getConversation",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConversations",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listWorkflowRuns",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getWorkflowEffectiveness",
      ),
    ],
  });
});
