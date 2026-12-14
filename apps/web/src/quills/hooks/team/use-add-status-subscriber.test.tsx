import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { addStatusSubscriberFixture } from "../../api/team/add-status-subscriber.fixture";
import { useAddStatusSubscriber } from "./use-add-status-subscriber";
describe("useAddStatusSubscriber", () => {
  describeHookContract({
    kind: "mutation",
    hook: useAddStatusSubscriber,
    operationId: "addQuillsStatusSubscriber",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { email: "person@example.test" },
    },
    response: addStatusSubscriberFixture.ok(),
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
