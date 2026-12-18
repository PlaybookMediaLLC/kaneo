import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteConversationViewFixture } from "../../api/team/delete-conversation-view.fixture";
import { useDeleteConversationView } from "./use-delete-conversation-view";
describe("useDeleteConversationView", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteConversationView,
    operationId: "deleteQuillsConversationView",
    request: {
      param: { workspaceId: "workspace_test_1", viewId: "view-id_test_1" },
    },
    response: deleteConversationViewFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConversationViews",
      ),
    ],
  });
});
