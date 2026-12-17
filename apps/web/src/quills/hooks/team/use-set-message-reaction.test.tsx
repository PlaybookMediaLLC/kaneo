import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { setMessageReactionFixture } from "../../api/team/set-message-reaction.fixture";
import { useSetMessageReaction } from "./use-set-message-reaction";
describe("useSetMessageReaction", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSetMessageReaction,
    operationId: "setQuillsMessageReaction",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
      query: { emoji: "👍" },
    },
    response: setMessageReactionFixture.ok(),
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
