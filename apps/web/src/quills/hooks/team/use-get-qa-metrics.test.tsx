import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getQaMetricsFixture } from "../../api/team/get-qa-metrics.fixture";
import { useGetQaMetrics } from "./use-get-qa-metrics";
describe("useGetQaMetrics", () => {
  describeHookContract({
    kind: "query",
    hook: useGetQaMetrics,
    operationId: "getQuillsQaMetrics",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getQaMetricsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
