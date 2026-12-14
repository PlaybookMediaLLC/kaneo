import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { reorderStatusComponents } from "./reorder-status-components";
import { reorderStatusComponentsFixture } from "./reorder-status-components.fixture";
describe("reorderStatusComponents", () => {
  describeOperationContract({
    operationId: "reorderQuillsStatusComponents",
    operation: reorderStatusComponents,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { componentIds: [] },
    },
    response: reorderStatusComponentsFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/status/components/order",
    statuses: [401, 403, 404, 409, 429],
  });
});
