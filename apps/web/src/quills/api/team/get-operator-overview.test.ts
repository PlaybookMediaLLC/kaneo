import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getOperatorOverview } from "./get-operator-overview";
import { getOperatorOverviewFixture } from "./get-operator-overview.fixture";
describe("getOperatorOverview", () => {
  describeOperationContract({
    operationId: "getQuillsOperatorOverview",
    operation: getOperatorOverview,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getOperatorOverviewFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/operator/overview",
    statuses: [401, 403, 429],
  });
});
