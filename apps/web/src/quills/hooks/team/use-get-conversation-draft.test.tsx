import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getConversationDraftFixture } from "../../api/team/get-conversation-draft.fixture";
import { useGetConversationDraft } from "./use-get-conversation-draft";
describe("useGetConversationDraft", () => {
  describeHookContract({
    kind: "query",
    hook: useGetConversationDraft,
    operationId: "getQuillsConversationDraft",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", conversationId: "conversation-id_test_1" },
    },
    response: getConversationDraftFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
