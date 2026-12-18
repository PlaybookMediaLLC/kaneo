import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { applyMacro } from "./apply-macro";
import { applyMacroFixture } from "./apply-macro.fixture";
describe("applyMacro", () => {
  describeOperationContract({
    operationId: "applyQuillsMacro",
    operation: applyMacro,
    request: {
      param: { workspaceId: "workspace_test_1", macroId: "macro-id_test_1" },
      json: { conversationId: "conversation_id_test_1" },
    },
    response: applyMacroFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/macros/macro-id_test_1/apply",
    statuses: [401, 403, 404, 429],
  });
});
