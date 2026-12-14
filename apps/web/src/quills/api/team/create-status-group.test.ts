import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createStatusGroup } from "./create-status-group";
import { createStatusGroupFixture } from "./create-status-group.fixture";
describe("createStatusGroup", () => {
  describeOperationContract({
    operationId: "createQuillsStatusGroup",
    operation: createStatusGroup,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value" },
    },
    response: createStatusGroupFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/status/groups",
    statuses: [401, 403, 429],
  });
});
