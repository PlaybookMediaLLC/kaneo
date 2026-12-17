import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { exportConversationTranscript } from "./export-conversation-transcript";
import { exportConversationTranscriptFixture } from "./export-conversation-transcript.fixture";
describe("exportConversationTranscript", () => {
  describeOperationContract({
    operationId: "exportQuillsConversationTranscript",
    operation: exportConversationTranscript,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    response: exportConversationTranscriptFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/transcript",
    statuses: [401, 403, 404, 409, 429],
  });
});
