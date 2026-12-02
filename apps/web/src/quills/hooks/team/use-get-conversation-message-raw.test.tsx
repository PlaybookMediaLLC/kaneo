import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getConversationMessageRawFixture } from "../../api/team/get-conversation-message-raw.fixture";
import { useGetConversationMessageRaw } from "./use-get-conversation-message-raw";
describe("useGetConversationMessageRaw", () => {
  describeHookContract({
    kind: "query",
    hook: useGetConversationMessageRaw,
    operationId: "getQuillsConversationMessageRaw",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        messageId: "message-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", messageId: "message-id_test_1" },
    },
    response: getConversationMessageRawFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
