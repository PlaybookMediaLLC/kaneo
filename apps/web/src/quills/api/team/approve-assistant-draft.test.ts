import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { approveAssistantDraft } from "./approve-assistant-draft";
import { approveAssistantDraftFixture } from "./approve-assistant-draft.fixture";
describe("approveAssistantDraft", () => {
  describeOperationContract({
    operationId: "approveQuillsAssistantDraft",
    operation: approveAssistantDraft,
    request: {
      param: { workspaceId: "workspace_test_1", draftId: "draft-id_test_1" },
      json: { content: "value" },
    },
    response: approveAssistantDraftFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant-drafts/draft-id_test_1/approve",
    statuses: [401, 403, 404, 409, 429],
  });
});
