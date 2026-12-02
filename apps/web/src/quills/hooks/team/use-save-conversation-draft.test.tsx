import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { saveConversationDraftFixture } from "../../api/team/save-conversation-draft.fixture";
import { useSaveConversationDraft } from "./use-save-conversation-draft";
describe("useSaveConversationDraft", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSaveConversationDraft,
    operationId: "saveQuillsConversationDraft",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
      json: { body: "value" },
    },
    response: saveConversationDraftFixture.ok(),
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
