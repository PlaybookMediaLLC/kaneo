import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listMacros } from "./list-macros";
import { listMacrosFixture } from "./list-macros.fixture";
describe("listMacros", () => {
  describeOperationContract({
    operationId: "listQuillsMacros",
    operation: listMacros,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listMacrosFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/macros",
    statuses: [401, 403, 429],
  });
});
