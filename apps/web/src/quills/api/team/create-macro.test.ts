import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createMacro } from "./create-macro";
import { createMacroFixture } from "./create-macro.fixture";
describe("createMacro", () => {
  describeOperationContract({
    operationId: "createQuillsMacro",
    operation: createMacro,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", body: "value" },
    },
    response: createMacroFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/macros",
    statuses: [401, 403, 404, 429],
  });
});
