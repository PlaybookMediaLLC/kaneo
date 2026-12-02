import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getConversationDraft } from "./get-conversation-draft";
import { getConversationDraftFixture } from "./get-conversation-draft.fixture";
describe("getConversationDraft", () => {
  describeOperationContract({
    operationId: "getQuillsConversationDraft",
    operation: getConversationDraft,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    response: getConversationDraftFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/drafts",
    statuses: [401, 403, 404, 429],
  });
});
