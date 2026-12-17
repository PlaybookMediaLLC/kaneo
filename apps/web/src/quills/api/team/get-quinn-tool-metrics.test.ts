import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getQuinnToolMetrics } from "./get-quinn-tool-metrics";
import { getQuinnToolMetricsFixture } from "./get-quinn-tool-metrics.fixture";
describe("getQuinnToolMetrics", () => {
  describeOperationContract({
    operationId: "getQuillsQuinnToolMetrics",
    operation: getQuinnToolMetrics,
    request: {
      param: { workspaceId: "workspace_test_1" },
      query: { from: "value", to: "value" },
    },
    response: getQuinnToolMetricsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/analytics/tools",
    statuses: [401, 403, 429],
  });
});
