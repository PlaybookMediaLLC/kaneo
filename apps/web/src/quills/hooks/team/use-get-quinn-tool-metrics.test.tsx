import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getQuinnToolMetricsFixture } from "../../api/team/get-quinn-tool-metrics.fixture";
import { useGetQuinnToolMetrics } from "./use-get-quinn-tool-metrics";
describe("useGetQuinnToolMetrics", () => {
  describeHookContract({
    kind: "query",
    hook: useGetQuinnToolMetrics,
    operationId: "getQuillsQuinnToolMetrics",
    request: {
      param: { workspaceId: "workspace_test_1" },
      query: { from: "value", to: "value" },
    },
    emptyRequest: {
      param: { workspaceId: "" },
      query: { from: "value", to: "value" },
    },
    response: getQuinnToolMetricsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
