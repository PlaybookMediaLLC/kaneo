import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { exportConversationTranscriptFixture } from "../../api/team/export-conversation-transcript.fixture";
import { useExportConversationTranscript } from "./use-export-conversation-transcript";
describe("useExportConversationTranscript", () => {
  describeHookContract({
    kind: "mutation",
    hook: useExportConversationTranscript,
    operationId: "exportQuillsConversationTranscript",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    response: exportConversationTranscriptFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
