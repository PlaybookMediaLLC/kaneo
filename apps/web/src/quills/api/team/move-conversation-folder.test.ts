import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { moveConversationFolder } from "./move-conversation-folder";
import { moveConversationFolderFixture } from "./move-conversation-folder.fixture";
describe("moveConversationFolder", () => {
  describeOperationContract({
    operationId: "moveQuillsConversationFolder",
    operation: moveConversationFolder,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
      json: { folderRole: "inbox" },
    },
    response: moveConversationFolderFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/conversations/conversation-id_test_1/move",
    statuses: [401, 403, 404, 429],
  });
});
