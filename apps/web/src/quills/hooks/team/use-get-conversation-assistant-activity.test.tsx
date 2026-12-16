import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getConversationAssistantActivityFixture } from "../../api/team/get-conversation-assistant-activity.fixture";
import { useGetConversationAssistantActivity } from "./use-get-conversation-assistant-activity";
describe("useGetConversationAssistantActivity", () => {
  describeHookContract({
    kind: "query",
    hook: useGetConversationAssistantActivity,
    operationId: "getQuillsConversationAssistantActivity",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", conversationId: "conversation-id_test_1" },
    },
    response: getConversationAssistantActivityFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
