import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createStatusComponent } from "./create-status-component";
import { createStatusComponentFixture } from "./create-status-component.fixture";
describe("createStatusComponent", () => {
  describeOperationContract({
    operationId: "createQuillsStatusComponent",
    operation: createStatusComponent,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value" },
    },
    response: createStatusComponentFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/status/components",
    statuses: [401, 403, 404, 429],
  });
});
