import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listStatusSubscribers } from "./list-status-subscribers";
import { listStatusSubscribersFixture } from "./list-status-subscribers.fixture";
describe("listStatusSubscribers", () => {
  describeOperationContract({
    operationId: "listQuillsStatusSubscribers",
    operation: listStatusSubscribers,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listStatusSubscribersFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/status/subscribers",
    statuses: [401, 403, 429],
  });
});
