import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getCsatReportFixture } from "../../api/team/get-csat-report.fixture";
import { useGetCsatReport } from "./use-get-csat-report";
describe("useGetCsatReport", () => {
  describeHookContract({
    kind: "query",
    hook: useGetCsatReport,
    operationId: "getQuillsCsatReport",
    request: {
      param: { workspaceId: "workspace_test_1" },
      query: {
        from: "2026-11-01T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
      },
    },
    emptyRequest: {
      param: { workspaceId: "" },
      query: {
        from: "2026-11-01T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
      },
    },
    response: getCsatReportFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
