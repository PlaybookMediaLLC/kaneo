import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getCopilotUsageMetricsFixture } from "../../api/team/get-copilot-usage-metrics.fixture";
import { useGetCopilotUsageMetrics } from "./use-get-copilot-usage-metrics";
describe("useGetCopilotUsageMetrics", () => {
  describeHookContract({
    kind: "query",
    hook: useGetCopilotUsageMetrics,
    operationId: "getQuillsCopilotUsageMetrics",
    request: {
      param: { workspaceId: "workspace_test_1" },
      query: { from: "value", to: "value" },
    },
    emptyRequest: {
      param: { workspaceId: "" },
      query: { from: "value", to: "value" },
    },
    response: getCopilotUsageMetricsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
