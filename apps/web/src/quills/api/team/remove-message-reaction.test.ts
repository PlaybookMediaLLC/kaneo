import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { removeMessageReaction } from "./remove-message-reaction";
import { removeMessageReactionFixture } from "./remove-message-reaction.fixture";
describe("removeMessageReaction", () => {
  describeOperationContract({
    operationId: "removeQuillsMessageReaction",
    operation: removeMessageReaction,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
      query: { emoji: "👍" },
    },
    response: removeMessageReactionFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/conversation-messages/message-id_test_1/reactions",
    statuses: [401, 403, 404, 409, 429],
  });
});
