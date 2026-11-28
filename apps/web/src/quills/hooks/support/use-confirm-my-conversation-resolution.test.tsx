import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { confirmMyConversationResolutionFixture } from "../../api/support/confirm-my-conversation-resolution.fixture";
import { useConfirmMyConversationResolution } from "./use-confirm-my-conversation-resolution";
describe("useConfirmMyConversationResolution", () => {
  describeHookContract({
    kind: "mutation",
    hook: useConfirmMyConversationResolution,
    operationId: "confirmQuillsMyConversationResolution",
    request: {
      param: {
        workspace: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    response: confirmMyConversationResolutionFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "support",
        "getMyConversation",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "support",
        "listMyConversationMessages",
      ),
    ],
  });
});
