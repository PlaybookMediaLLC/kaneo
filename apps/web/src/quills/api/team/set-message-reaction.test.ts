import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { setMessageReaction } from "./set-message-reaction";
import { setMessageReactionFixture } from "./set-message-reaction.fixture";
describe("setMessageReaction", () => {
  describeOperationContract({
    operationId: "setQuillsMessageReaction",
    operation: setMessageReaction,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
      query: { emoji: "👍" },
    },
    response: setMessageReactionFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/conversation-messages/message-id_test_1/reactions",
    statuses: [401, 403, 404, 409, 429],
  });
});
