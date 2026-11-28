import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { setConversationRequester } from "./set-conversation-requester";
import { setConversationRequesterFixture } from "./set-conversation-requester.fixture";
describe("setConversationRequester", () => {
  describeOperationContract({
    operationId: "setQuillsConversationRequester",
    operation: setConversationRequester,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
      json: { email: "person@example.test" },
    },
    response: setConversationRequesterFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/requester",
    statuses: [401, 403, 404, 409, 429],
  });
});
