import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { markConversationUnreadFromMessageFixture } from "../../api/team/mark-conversation-unread-from-message.fixture";
import { useMarkConversationUnreadFromMessage } from "./use-mark-conversation-unread-from-message";
describe("useMarkConversationUnreadFromMessage", () => {
  describeHookContract({
    kind: "mutation",
    hook: useMarkConversationUnreadFromMessage,
    operationId: "markQuillsConversationUnreadFromMessage",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
      json: {},
    },
    response: markConversationUnreadFromMessageFixture.ok(),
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
    ],
  });
});
