import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { reprocessConversationMessageFixture } from "../../api/team/reprocess-conversation-message.fixture";
import { useReprocessConversationMessage } from "./use-reprocess-conversation-message";
describe("useReprocessConversationMessage", () => {
  describeHookContract({
    kind: "mutation",
    hook: useReprocessConversationMessage,
    operationId: "reprocessQuillsConversationMessage",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: reprocessConversationMessageFixture.ok(),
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
