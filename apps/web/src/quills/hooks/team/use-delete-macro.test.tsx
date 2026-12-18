import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteMacroFixture } from "../../api/team/delete-macro.fixture";
import { useDeleteMacro } from "./use-delete-macro";
describe("useDeleteMacro", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteMacro,
    operationId: "deleteQuillsMacro",
    request: {
      param: { workspaceId: "workspace_test_1", macroId: "macro-id_test_1" },
    },
    response: deleteMacroFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listMacros",
      ),
    ],
  });
});
