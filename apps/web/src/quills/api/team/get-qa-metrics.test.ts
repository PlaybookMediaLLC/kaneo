import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getQaMetrics } from "./get-qa-metrics";
import { getQaMetricsFixture } from "./get-qa-metrics.fixture";
describe("getQaMetrics", () => {
  describeOperationContract({
    operationId: "getQuillsQaMetrics",
    operation: getQaMetrics,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getQaMetricsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/qa/metrics",
    statuses: [401, 403, 429],
  });
});
