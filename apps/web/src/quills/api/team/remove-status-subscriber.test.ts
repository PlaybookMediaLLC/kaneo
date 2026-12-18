import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { removeStatusSubscriber } from "./remove-status-subscriber";
import { removeStatusSubscriberFixture } from "./remove-status-subscriber.fixture";
describe("removeStatusSubscriber", () => {
  describeOperationContract({
    operationId: "removeQuillsStatusSubscriber",
    operation: removeStatusSubscriber,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        principalId: "principal-id_test_1",
      },
    },
    response: removeStatusSubscriberFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/status/subscribers/principal-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
