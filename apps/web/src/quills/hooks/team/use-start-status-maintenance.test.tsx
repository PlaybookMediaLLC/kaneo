import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { startStatusMaintenanceFixture } from "../../api/team/start-status-maintenance.fixture";
import { useStartStatusMaintenance } from "./use-start-status-maintenance";
describe("useStartStatusMaintenance", () => {
  describeHookContract({
    kind: "mutation",
    hook: useStartStatusMaintenance,
    operationId: "startQuillsStatusMaintenance",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        incidentId: "incident-id_test_1",
      },
    },
    response: startStatusMaintenanceFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listStatusIncidents",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getStatusSummary",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listStatusComponents",
      ),
    ],
  });
});
