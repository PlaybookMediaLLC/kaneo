import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listConversationSharesFixture } from "../../api/team/list-conversation-shares.fixture";
import { useListConversationShares } from "./use-list-conversation-shares";
describe("useListConversationShares", () => {
  describeHookContract({
    kind: "query",
    hook: useListConversationShares,
    operationId: "listQuillsConversationShares",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", conversationId: "conversation-id_test_1" },
    },
    response: listConversationSharesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
