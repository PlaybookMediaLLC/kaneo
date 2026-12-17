import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getCopilotUsageMetrics } from "./get-copilot-usage-metrics";
import { getCopilotUsageMetricsFixture } from "./get-copilot-usage-metrics.fixture";
describe("getCopilotUsageMetrics", () => {
  describeOperationContract({
    operationId: "getQuillsCopilotUsageMetrics",
    operation: getCopilotUsageMetrics,
    request: {
      param: { workspaceId: "workspace_test_1" },
      query: { from: "value", to: "value" },
    },
    response: getCopilotUsageMetricsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/analytics/copilot",
    statuses: [401, 403, 429],
  });
});
