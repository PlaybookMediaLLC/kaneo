import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getWorkspaceContext } from "./get-workspace-context";
import { getWorkspaceContextFixture } from "./get-workspace-context.fixture";
describe("getWorkspaceContext", () => {
  describeOperationContract({
    operationId: "getQuillsWorkspaceContext",
    operation: getWorkspaceContext,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getWorkspaceContextFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/context",
    statuses: [401, 403, 404, 429],
  });
});
