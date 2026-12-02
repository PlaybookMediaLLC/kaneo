import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { retryConversationMessageSendFixture } from "../../api/team/retry-conversation-message-send.fixture";
import { useRetryConversationMessageSend } from "./use-retry-conversation-message-send";
describe("useRetryConversationMessageSend", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRetryConversationMessageSend,
    operationId: "retryQuillsConversationMessageSend",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: retryConversationMessageSendFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConversationMessages",
      ),
    ],
  });
});
