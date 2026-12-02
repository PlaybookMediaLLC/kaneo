import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getConversationMessageRaw } from "./get-conversation-message-raw";
import { getConversationMessageRawFixture } from "./get-conversation-message-raw.fixture";
describe("getConversationMessageRaw", () => {
  describeOperationContract({
    operationId: "getQuillsConversationMessageRaw",
    operation: getConversationMessageRaw,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
    },
    response: getConversationMessageRawFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/conversation-messages/message-id_test_1/raw",
    statuses: [401, 403, 404, 429],
  });
});
