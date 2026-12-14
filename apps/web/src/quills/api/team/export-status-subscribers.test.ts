import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { exportStatusSubscribers } from "./export-status-subscribers";
import { exportStatusSubscribersFixture } from "./export-status-subscribers.fixture";
describe("exportStatusSubscribers", () => {
  describeOperationContract({
    operationId: "exportQuillsStatusSubscribers",
    operation: exportStatusSubscribers,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: exportStatusSubscribersFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/status/subscribers/export",
    statuses: [401, 403, 409, 429],
  });
});
