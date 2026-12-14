import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { dismissAssistantDraftFixture } from "../../api/team/dismiss-assistant-draft.fixture";
import { useDismissAssistantDraft } from "./use-dismiss-assistant-draft";
describe("useDismissAssistantDraft", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDismissAssistantDraft,
    operationId: "dismissQuillsAssistantDraft",
    request: {
      param: { workspaceId: "workspace_test_1", draftId: "draft-id_test_1" },
    },
    response: dismissAssistantDraftFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConversationAssistantDrafts",
      ),
    ],
  });
});
