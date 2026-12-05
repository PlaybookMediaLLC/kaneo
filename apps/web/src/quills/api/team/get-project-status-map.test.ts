import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getProjectStatusMap } from "./get-project-status-map";
import { getProjectStatusMapFixture } from "./get-project-status-map.fixture";
describe("getProjectStatusMap", () => {
  describeOperationContract({
    operationId: "getQuillsProjectStatusMap",
    operation: getProjectStatusMap,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        projectId: "project-id_test_1",
      },
    },
    response: getProjectStatusMapFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/projects/project-id_test_1/status-map",
    statuses: [401, 403, 404, 429],
  });
});
