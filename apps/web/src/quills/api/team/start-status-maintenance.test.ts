import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { startStatusMaintenance } from "./start-status-maintenance";
import { startStatusMaintenanceFixture } from "./start-status-maintenance.fixture";
describe("startStatusMaintenance", () => {
  describeOperationContract({
    operationId: "startQuillsStatusMaintenance",
    operation: startStatusMaintenance,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        incidentId: "incident-id_test_1",
      },
    },
    response: startStatusMaintenanceFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/status/incidents/incident-id_test_1/start",
    statuses: [401, 403, 404, 409, 429],
  });
});
