import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { revokeConversationShareFixture } from "../../api/team/revoke-conversation-share.fixture";
import { useRevokeConversationShare } from "./use-revoke-conversation-share";
describe("useRevokeConversationShare", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRevokeConversationShare,
    operationId: "revokeQuillsConversationShare",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
        shareId: "share-id_test_1",
      },
    },
    response: revokeConversationShareFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConversationShares",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getConversation",
      ),
    ],
  });
});
