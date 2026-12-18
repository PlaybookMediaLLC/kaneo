import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { unpinConversationViewFixture } from "../../api/team/unpin-conversation-view.fixture";
import { useUnpinConversationView } from "./use-unpin-conversation-view";
describe("useUnpinConversationView", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUnpinConversationView,
    operationId: "unpinQuillsConversationView",
    request: {
      param: { workspaceId: "workspace_test_1", viewId: "view-id_test_1" },
    },
    response: unpinConversationViewFixture.ok(),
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
