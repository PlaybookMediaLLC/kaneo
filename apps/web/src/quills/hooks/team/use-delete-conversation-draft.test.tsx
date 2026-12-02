import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteConversationDraftFixture } from "../../api/team/delete-conversation-draft.fixture";
import { useDeleteConversationDraft } from "./use-delete-conversation-draft";
describe("useDeleteConversationDraft", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteConversationDraft,
    operationId: "deleteQuillsConversationDraft",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    response: deleteConversationDraftFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getConversationDraft",
      ),
    ],
  });
});
