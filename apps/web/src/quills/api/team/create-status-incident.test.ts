import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createStatusIncident } from "./create-status-incident";
import { createStatusIncidentFixture } from "./create-status-incident.fixture";
describe("createStatusIncident", () => {
  describeOperationContract({
    operationId: "createQuillsStatusIncident",
    operation: createStatusIncident,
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
    method: "post",
    path: "/api/quills/workspace_test_1/status/incidents",
    statuses: [401, 403, 404, 429],
  });
});
