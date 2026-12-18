import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getHelpCenterSearchInsightsFixture } from "../../api/team/get-help-center-search-insights.fixture";
import { useGetHelpCenterSearchInsights } from "./use-get-help-center-search-insights";
describe("useGetHelpCenterSearchInsights", () => {
  describeHookContract({
    kind: "query",
    hook: useGetHelpCenterSearchInsights,
    operationId: "getQuillsHelpCenterSearchInsights",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getHelpCenterSearchInsightsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
