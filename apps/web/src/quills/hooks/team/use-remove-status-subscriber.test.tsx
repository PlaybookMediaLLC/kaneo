import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { removeStatusSubscriberFixture } from "../../api/team/remove-status-subscriber.fixture";
import { useRemoveStatusSubscriber } from "./use-remove-status-subscriber";
describe("useRemoveStatusSubscriber", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRemoveStatusSubscriber,
    operationId: "removeQuillsStatusSubscriber",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        principalId: "principal-id_test_1",
      },
    },
    response: removeStatusSubscriberFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listStatusSubscribers",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getStatusSummary",
      ),
    ],
  });
});
