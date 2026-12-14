import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateStatusGroup } from "./update-status-group";
import { updateStatusGroupFixture } from "./update-status-group.fixture";
describe("updateStatusGroup", () => {
  describeOperationContract({
    operationId: "updateQuillsStatusGroup",
    operation: updateStatusGroup,
    request: {
      param: { workspaceId: "workspace_test_1", groupId: "group-id_test_1" },
      json: {},
    },
    response: updateStatusGroupFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/status/groups/group-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
