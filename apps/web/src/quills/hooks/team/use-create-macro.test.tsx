import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createMacroFixture } from "../../api/team/create-macro.fixture";
import { useCreateMacro } from "./use-create-macro";
describe("useCreateMacro", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateMacro,
    operationId: "createQuillsMacro",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", body: "value" },
    },
    response: createMacroFixture.ok(),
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
