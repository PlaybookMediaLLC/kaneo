import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteStatusIncidentFixture } from "../../api/team/delete-status-incident.fixture";
import { useDeleteStatusIncident } from "./use-delete-status-incident";
describe("useDeleteStatusIncident", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteStatusIncident,
    operationId: "deleteQuillsStatusIncident",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        incidentId: "incident-id_test_1",
      },
    },
    response: deleteStatusIncidentFixture.ok(),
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
