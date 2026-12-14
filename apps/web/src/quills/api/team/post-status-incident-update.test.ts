import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { postStatusIncidentUpdate } from "./post-status-incident-update";
import { postStatusIncidentUpdateFixture } from "./post-status-incident-update.fixture";
describe("postStatusIncidentUpdate", () => {
  describeOperationContract({
    operationId: "postQuillsStatusIncidentUpdate",
    operation: postStatusIncidentUpdate,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        incidentId: "incident-id_test_1",
      },
      json: { status: "investigating", body: "value" },
    },
    response: postStatusIncidentUpdateFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/status/incidents/incident-id_test_1/updates",
    statuses: [401, 403, 404, 429],
  });
});
