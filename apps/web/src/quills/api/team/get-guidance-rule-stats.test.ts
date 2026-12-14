import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getGuidanceRuleStats } from "./get-guidance-rule-stats";
import { getGuidanceRuleStatsFixture } from "./get-guidance-rule-stats.fixture";
describe("getGuidanceRuleStats", () => {
  describeOperationContract({
    operationId: "getQuillsGuidanceRuleStats",
    operation: getGuidanceRuleStats,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getGuidanceRuleStatsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/guidance-rules/stats",
    statuses: [401, 403, 429],
  });
});
