import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { setConversationViewer } from "./set-conversation-viewer";
describe("setConversationViewer", () => {
  describeOperationContract({
    operationId: "setQuillsConversationViewer",
    operation: setConversationViewer,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
      json: { state: "viewing" },
    },
    response: { ok: true },
    method: "put",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/presence",
    statuses: [401, 403, 404, 409, 429],
  });
});
