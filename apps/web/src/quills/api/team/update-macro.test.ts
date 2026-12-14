import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateMacro } from "./update-macro";
import { updateMacroFixture } from "./update-macro.fixture";
describe("updateMacro", () => {
  describeOperationContract({
    operationId: "updateQuillsMacro",
    operation: updateMacro,
    request: {
      param: { workspaceId: "workspace_test_1", macroId: "macro-id_test_1" },
      json: {},
    },
    response: updateMacroFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/macros/macro-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
