import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getGuidanceRuleStatsFixture } from "../../api/team/get-guidance-rule-stats.fixture";
import { useGetGuidanceRuleStats } from "./use-get-guidance-rule-stats";
describe("useGetGuidanceRuleStats", () => {
  describeHookContract({
    kind: "query",
    hook: useGetGuidanceRuleStats,
    operationId: "getQuillsGuidanceRuleStats",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getGuidanceRuleStatsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
