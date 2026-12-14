import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getHelpCenterSearchInsights } from "./get-help-center-search-insights";
import { getHelpCenterSearchInsightsFixture } from "./get-help-center-search-insights.fixture";
describe("getHelpCenterSearchInsights", () => {
  describeOperationContract({
    operationId: "getQuillsHelpCenterSearchInsights",
    operation: getHelpCenterSearchInsights,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getHelpCenterSearchInsightsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/search-insights",
    statuses: [401, 403, 429],
  });
});
