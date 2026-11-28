import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { confirmMyConversationResolution } from "./confirm-my-conversation-resolution";
import { confirmMyConversationResolutionFixture } from "./confirm-my-conversation-resolution.fixture";
describe("confirmMyConversationResolution", () => {
  describeOperationContract({
    operationId: "confirmQuillsMyConversationResolution",
    operation: confirmMyConversationResolution,
    request: {
      param: {
        workspace: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    response: confirmMyConversationResolutionFixture.ok(),
    method: "post",
    path: "/api/quills-public/workspace_test_1/support/conversations/conversation-id_test_1/confirm-resolution",
    statuses: [401, 403, 404, 429],
  });
});
