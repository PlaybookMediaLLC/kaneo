import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteConversationDraft } from "./delete-conversation-draft";
import { deleteConversationDraftFixture } from "./delete-conversation-draft.fixture";
describe("deleteConversationDraft", () => {
  describeOperationContract({
    operationId: "deleteQuillsConversationDraft",
    operation: deleteConversationDraft,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    response: deleteConversationDraftFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/drafts",
    statuses: [401, 403, 404, 429],
  });
});
