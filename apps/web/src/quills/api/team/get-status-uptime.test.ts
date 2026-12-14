import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getStatusUptime } from "./get-status-uptime";
import { getStatusUptimeFixture } from "./get-status-uptime.fixture";
describe("getStatusUptime", () => {
  describeOperationContract({
    operationId: "getQuillsStatusUptime",
    operation: getStatusUptime,
    request: {
      param: { workspaceId: "workspace_test_1" },
      query: { componentIds: "value" },
    },
    response: getStatusUptimeFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/status/uptime",
    statuses: [401, 403, 429],
  });
});
