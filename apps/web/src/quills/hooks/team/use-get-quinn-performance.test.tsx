import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getQuinnPerformanceFixture } from "../../api/team/get-quinn-performance.fixture";
import { useGetQuinnPerformance } from "./use-get-quinn-performance";
describe("useGetQuinnPerformance", () => {
  describeHookContract({
    kind: "query",
    hook: useGetQuinnPerformance,
    operationId: "getQuillsQuinnPerformance",
    request: {
      param: { workspaceId: "workspace_test_1" },
      query: { from: "value", to: "value" },
    },
    emptyRequest: {
      param: { workspaceId: "" },
      query: { from: "value", to: "value" },
    },
    response: getQuinnPerformanceFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
