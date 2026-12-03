import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { saveConversationDraft } from "./save-conversation-draft";
import { saveConversationDraftFixture } from "./save-conversation-draft.fixture";
describe("saveConversationDraft", () => {
  describeOperationContract({
    operationId: "saveQuillsConversationDraft",
    operation: saveConversationDraft,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
      json: { body: "value" },
    },
    response: saveConversationDraftFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/drafts",
    statuses: [400, 401, 403, 404, 429],
  });
});
