import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listStatusComponents } from "./list-status-components";
import { listStatusComponentsFixture } from "./list-status-components.fixture";
describe("listStatusComponents", () => {
  describeOperationContract({
    operationId: "listQuillsStatusComponents",
    operation: listStatusComponents,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listStatusComponentsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/status/components",
    statuses: [401, 403, 429],
  });
});
