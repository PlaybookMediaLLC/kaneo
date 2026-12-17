import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getCsatReport } from "./get-csat-report";
import { getCsatReportFixture } from "./get-csat-report.fixture";
describe("getCsatReport", () => {
  describeOperationContract({
    operationId: "getQuillsCsatReport",
    operation: getCsatReport,
    request: {
      param: { workspaceId: "workspace_test_1" },
      query: {
        from: "2026-11-01T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
      },
    },
    response: getCsatReportFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/support/reporting/csat",
    statuses: [401, 403, 429],
  });
});
