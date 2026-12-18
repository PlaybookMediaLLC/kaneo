import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { rejectAssistantActionFixture } from "../../api/team/reject-assistant-action.fixture";
import { useRejectAssistantAction } from "./use-reject-assistant-action";
describe("useRejectAssistantAction", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRejectAssistantAction,
    operationId: "rejectQuillsAssistantAction",
    request: {
      param: { workspaceId: "workspace_test_1", actionId: "action-id_test_1" },
    },
    response: rejectAssistantActionFixture.ok(),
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
