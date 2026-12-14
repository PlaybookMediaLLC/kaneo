import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { decideAssistantActionFixture } from "../../api/team/decide-assistant-action.fixture";
import { useDecideAssistantAction } from "./use-decide-assistant-action";
describe("useDecideAssistantAction", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDecideAssistantAction,
    operationId: "decideQuillsAssistantAction",
    request: {
      param: { workspaceId: "workspace_test_1", actionId: "action-id_test_1" },
      json: { decision: "approve" },
    },
    response: decideAssistantActionFixture.ok(),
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
