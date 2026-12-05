import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { markConversationUnreadFromMessage } from "./mark-conversation-unread-from-message";
import { markConversationUnreadFromMessageFixture } from "./mark-conversation-unread-from-message.fixture";
describe("markConversationUnreadFromMessage", () => {
  describeOperationContract({
    operationId: "markQuillsConversationUnreadFromMessage",
    operation: markConversationUnreadFromMessage,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
      json: {},
    },
    response: markConversationUnreadFromMessageFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/unread",
    statuses: [401, 403, 404, 409, 429],
  });
});
