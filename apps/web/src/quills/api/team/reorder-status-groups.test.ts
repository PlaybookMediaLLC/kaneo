import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { reorderStatusGroups } from "./reorder-status-groups";
import { reorderStatusGroupsFixture } from "./reorder-status-groups.fixture";
describe("reorderStatusGroups", () => {
  describeOperationContract({
    operationId: "reorderQuillsStatusGroups",
    operation: reorderStatusGroups,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { groupIds: [] },
    },
    response: reorderStatusGroupsFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/status/groups/order",
    statuses: [401, 403, 404, 409, 429],
  });
});
