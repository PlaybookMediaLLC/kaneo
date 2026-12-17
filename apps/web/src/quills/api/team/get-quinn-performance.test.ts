import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getQuinnPerformance } from "./get-quinn-performance";
import { getQuinnPerformanceFixture } from "./get-quinn-performance.fixture";
describe("getQuinnPerformance", () => {
  describeOperationContract({
    operationId: "getQuillsQuinnPerformance",
    operation: getQuinnPerformance,
    request: {
      param: { workspaceId: "workspace_test_1" },
      query: { from: "value", to: "value" },
    },
    response: getQuinnPerformanceFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/analytics/performance",
    statuses: [401, 403, 429],
  });
});
