import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { dismissAssistantDraft } from "./dismiss-assistant-draft";
import { dismissAssistantDraftFixture } from "./dismiss-assistant-draft.fixture";
describe("dismissAssistantDraft", () => {
  describeOperationContract({
    operationId: "dismissQuillsAssistantDraft",
    operation: dismissAssistantDraft,
    request: {
      param: { workspaceId: "workspace_test_1", draftId: "draft-id_test_1" },
    },
    response: dismissAssistantDraftFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant-drafts/draft-id_test_1/dismiss",
    statuses: [401, 403, 404, 409, 429],
  });
});
