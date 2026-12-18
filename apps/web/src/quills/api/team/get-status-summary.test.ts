import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getStatusSummary } from "./get-status-summary";
import { getStatusSummaryFixture } from "./get-status-summary.fixture";
describe("getStatusSummary", () => {
  describeOperationContract({
    operationId: "getQuillsStatusSummary",
    operation: getStatusSummary,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getStatusSummaryFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/status/summary",
    statuses: [401, 403, 429],
  });
});
