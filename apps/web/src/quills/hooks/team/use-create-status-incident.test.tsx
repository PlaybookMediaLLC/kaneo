import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createStatusIncidentFixture } from "../../api/team/create-status-incident.fixture";
import { useCreateStatusIncident } from "./use-create-status-incident";
describe("useCreateStatusIncident", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateStatusIncident,
    operationId: "createQuillsStatusIncident",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        kind: "incident",
        title: "value",
        status: "investigating",
        affectedComponents: [],
        body: "value",
      },
    },
    response: createStatusIncidentFixture.ok(),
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
