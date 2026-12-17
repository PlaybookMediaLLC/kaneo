import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { bulkUpdateConversationsFixture } from "../../api/team/bulk-update-conversations.fixture";
import { useBulkUpdateConversations } from "./use-bulk-update-conversations";
describe("useBulkUpdateConversations", () => {
  describeHookContract({
    kind: "mutation",
    hook: useBulkUpdateConversations,
    operationId: "bulkQuillsUpdateConversations",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        conversationIds: ["conversation_test_1"],
        action: { type: "assign", assigneePrincipalId: "me" },
      },
    },
    response: bulkUpdateConversationsFixture.ok(),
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
