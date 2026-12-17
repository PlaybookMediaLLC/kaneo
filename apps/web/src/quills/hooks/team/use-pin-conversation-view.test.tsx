import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { pinConversationViewFixture } from "../../api/team/pin-conversation-view.fixture";
import { usePinConversationView } from "./use-pin-conversation-view";
describe("usePinConversationView", () => {
  describeHookContract({
    kind: "mutation",
    hook: usePinConversationView,
    operationId: "pinQuillsConversationView",
    request: {
      param: { workspaceId: "workspace_test_1", viewId: "view-id_test_1" },
    },
    response: pinConversationViewFixture.ok(),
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
