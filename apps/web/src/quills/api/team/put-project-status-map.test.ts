import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { putProjectStatusMap } from "./put-project-status-map";
import { putProjectStatusMapFixture } from "./put-project-status-map.fixture";
describe("putProjectStatusMap", () => {
  describeOperationContract({
    operationId: "putQuillsProjectStatusMap",
    operation: putProjectStatusMap,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        projectId: "project-id_test_1",
      },
      json: { mappings: [] },
    },
    response: putProjectStatusMapFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/projects/project-id_test_1/status-map",
    statuses: [400, 401, 403, 404, 429],
  });
});
