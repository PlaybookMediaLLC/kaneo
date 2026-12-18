import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listCsatResponses } from "./list-csat-responses";
import { listCsatResponsesFixture } from "./list-csat-responses.fixture";
describe("listCsatResponses", () => {
  describeOperationContract({
    operationId: "listQuillsCsatResponses",
    operation: listCsatResponses,
    request: {
      param: { workspaceId: "workspace_test_1" },
      query: {
        limit: "25",
        from: "2026-11-01T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
      },
    },
    response: listCsatResponsesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/support/reporting/csat/responses",
    statuses: [401, 403, 429],
  });
});
