import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { moveConversationFolderFixture } from "../../api/team/move-conversation-folder.fixture";
import { useMoveConversationFolder } from "./use-move-conversation-folder";
describe("useMoveConversationFolder", () => {
  describeHookContract({
    kind: "mutation",
    hook: useMoveConversationFolder,
    operationId: "moveQuillsConversationFolder",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        conversationId: "conversation-id_test_1",
      },
      json: { folderRole: "inbox" },
    },
    response: moveConversationFolderFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getConversation",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConversations",
      ),
    ],
  });
});
