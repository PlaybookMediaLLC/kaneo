import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listConversationAssistantDrafts } from "./list-conversation-assistant-drafts";
import { listConversationAssistantDraftsFixture } from "./list-conversation-assistant-drafts.fixture";
describe("listConversationAssistantDrafts", () => {
  describeOperationContract({
    operationId: "listQuillsConversationAssistantDrafts",
    operation: listConversationAssistantDrafts,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    response: listConversationAssistantDraftsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/assistant-drafts",
    statuses: [401, 403, 404, 429],
  });
});
