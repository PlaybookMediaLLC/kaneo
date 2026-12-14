import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listStatusIncidents } from "./list-status-incidents";
import { listStatusIncidentsFixture } from "./list-status-incidents.fixture";
describe("listStatusIncidents", () => {
  describeOperationContract({
    operationId: "listQuillsStatusIncidents",
    operation: listStatusIncidents,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listStatusIncidentsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/status/incidents",
    statuses: [401, 403, 429],
  });
});
