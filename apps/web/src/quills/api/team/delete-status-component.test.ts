import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteStatusComponent } from "./delete-status-component";
import { deleteStatusComponentFixture } from "./delete-status-component.fixture";
describe("deleteStatusComponent", () => {
  describeOperationContract({
    operationId: "deleteQuillsStatusComponent",
    operation: deleteStatusComponent,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        componentId: "component-id_test_1",
      },
    },
    response: deleteStatusComponentFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/status/components/component-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
