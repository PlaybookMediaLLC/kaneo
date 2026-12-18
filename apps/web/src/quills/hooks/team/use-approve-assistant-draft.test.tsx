import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { approveAssistantDraftFixture } from "../../api/team/approve-assistant-draft.fixture";
import { useApproveAssistantDraft } from "./use-approve-assistant-draft";
describe("useApproveAssistantDraft", () => {
  describeHookContract({
    kind: "mutation",
    hook: useApproveAssistantDraft,
    operationId: "approveQuillsAssistantDraft",
    request: {
      param: { workspaceId: "workspace_test_1", draftId: "draft-id_test_1" },
      json: { content: "value" },
    },
    response: approveAssistantDraftFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConversationAssistantDrafts",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConversationMessages",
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
