import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { applyMacroFixture } from "../../api/team/apply-macro.fixture";
import { useApplyMacro } from "./use-apply-macro";
describe("useApplyMacro", () => {
  describeHookContract({
    kind: "mutation",
    hook: useApplyMacro,
    operationId: "applyQuillsMacro",
    request: {
      param: { workspaceId: "workspace_test_1", macroId: "macro-id_test_1" },
      json: { conversationId: "conversation_id_test_1" },
    },
    response: applyMacroFixture.ok(),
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
        "listConversationMessages",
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
        "getTeamCounts",
      ),
    ],
  });
});
