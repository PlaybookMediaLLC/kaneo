import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteStatusGroup } from "./delete-status-group";
import { deleteStatusGroupFixture } from "./delete-status-group.fixture";
describe("deleteStatusGroup", () => {
  describeOperationContract({
    operationId: "deleteQuillsStatusGroup",
    operation: deleteStatusGroup,
    request: {
      param: { workspaceId: "workspace_test_1", groupId: "group-id_test_1" },
    },
    response: deleteStatusGroupFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/status/groups/group-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
