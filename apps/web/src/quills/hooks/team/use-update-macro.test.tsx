import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateMacroFixture } from "../../api/team/update-macro.fixture";
import { useUpdateMacro } from "./use-update-macro";
describe("useUpdateMacro", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateMacro,
    operationId: "updateQuillsMacro",
    request: {
      param: { workspaceId: "workspace_test_1", macroId: "macro-id_test_1" },
      json: {},
    },
    response: updateMacroFixture.ok(),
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
