import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateConversationMessageFixture } from "../../api/team/update-conversation-message.fixture";
import { useUpdateConversationMessage } from "./use-update-conversation-message";
describe("useUpdateConversationMessage", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateConversationMessage,
    operationId: "updateQuillsConversationMessage",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
      json: { content: "value" },
    },
    response: updateConversationMessageFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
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
        "listFlaggedMessages",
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
        "getConversation",
      ),
    ],
  });
});
