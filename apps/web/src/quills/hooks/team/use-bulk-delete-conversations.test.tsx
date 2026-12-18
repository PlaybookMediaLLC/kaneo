import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { bulkDeleteConversationsFixture } from "../../api/team/bulk-delete-conversations.fixture";
import { useBulkDeleteConversations } from "./use-bulk-delete-conversations";
describe("useBulkDeleteConversations", () => {
  describeHookContract({
    kind: "mutation",
    hook: useBulkDeleteConversations,
    operationId: "bulkQuillsDeleteConversations",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { conversationIds: ["conversation_test_1"] },
    },
    response: bulkDeleteConversationsFixture.ok(),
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
        "listConversationMessages",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConversations",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getTeamCounts",
      ),
    ],
  });
});
