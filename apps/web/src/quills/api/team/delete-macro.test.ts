import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteMacro } from "./delete-macro";
import { deleteMacroFixture } from "./delete-macro.fixture";
describe("deleteMacro", () => {
  describeOperationContract({
    operationId: "deleteQuillsMacro",
    operation: deleteMacro,
    request: {
      param: { workspaceId: "workspace_test_1", macroId: "macro-id_test_1" },
    },
    response: deleteMacroFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/macros/macro-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
