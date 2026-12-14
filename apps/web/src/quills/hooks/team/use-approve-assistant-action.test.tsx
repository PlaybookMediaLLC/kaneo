import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { approveAssistantActionFixture } from "../../api/team/approve-assistant-action.fixture";
import { useApproveAssistantAction } from "./use-approve-assistant-action";
describe("useApproveAssistantAction", () => {
  describeHookContract({
    kind: "mutation",
    hook: useApproveAssistantAction,
    operationId: "approveQuillsAssistantAction",
    request: {
      param: { workspaceId: "workspace_test_1", actionId: "action-id_test_1" },
    },
    response: approveAssistantActionFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listAssistantPendingActions",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getAssistantPendingAction",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getConversation",
      ),
    ],
  });
});
