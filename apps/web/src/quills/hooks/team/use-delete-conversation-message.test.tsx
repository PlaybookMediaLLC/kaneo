import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteConversationMessageFixture } from "../../api/team/delete-conversation-message.fixture";
import { useDeleteConversationMessage } from "./use-delete-conversation-message";
describe("useDeleteConversationMessage", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteConversationMessage,
    operationId: "deleteQuillsConversationMessage",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: deleteConversationMessageFixture.ok(),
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
