import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listConversationAssistantDraftsFixture } from "../../api/team/list-conversation-assistant-drafts.fixture";
import { useListConversationAssistantDrafts } from "./use-list-conversation-assistant-drafts";
describe("useListConversationAssistantDrafts", () => {
  describeHookContract({
    kind: "query",
    hook: useListConversationAssistantDrafts,
    operationId: "listQuillsConversationAssistantDrafts",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", conversationId: "conversation-id_test_1" },
    },
    response: listConversationAssistantDraftsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
