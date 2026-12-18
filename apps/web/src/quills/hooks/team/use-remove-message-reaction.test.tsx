import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { removeMessageReactionFixture } from "../../api/team/remove-message-reaction.fixture";
import { useRemoveMessageReaction } from "./use-remove-message-reaction";
describe("useRemoveMessageReaction", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRemoveMessageReaction,
    operationId: "removeQuillsMessageReaction",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
      query: { emoji: "👍" },
    },
    response: removeMessageReactionFixture.ok(),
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
