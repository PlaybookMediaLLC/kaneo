import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateStatusComponent } from "./update-status-component";
import { updateStatusComponentFixture } from "./update-status-component.fixture";
describe("updateStatusComponent", () => {
  describeOperationContract({
    operationId: "updateQuillsStatusComponent",
    operation: updateStatusComponent,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        componentId: "component-id_test_1",
      },
      json: {},
    },
    response: updateStatusComponentFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/status/components/component-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
