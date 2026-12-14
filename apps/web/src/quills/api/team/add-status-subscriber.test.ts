import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { addStatusSubscriber } from "./add-status-subscriber";
import { addStatusSubscriberFixture } from "./add-status-subscriber.fixture";
describe("addStatusSubscriber", () => {
  describeOperationContract({
    operationId: "addQuillsStatusSubscriber",
    operation: addStatusSubscriber,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { email: "person@example.test" },
    },
    response: addStatusSubscriberFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/status/subscribers",
    statuses: [401, 403, 404, 429],
  });
});
