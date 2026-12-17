import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateConversationViewFixture } from "../../api/team/update-conversation-view.fixture";
import { useUpdateConversationView } from "./use-update-conversation-view";
describe("useUpdateConversationView", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateConversationView,
    operationId: "updateQuillsConversationView",
    request: {
      param: { workspaceId: "workspace_test_1", viewId: "view-id_test_1" },
      json: {},
    },
    response: updateConversationViewFixture.ok(),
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
