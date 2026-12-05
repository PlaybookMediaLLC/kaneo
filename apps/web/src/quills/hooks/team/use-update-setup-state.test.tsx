import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateSetupStateFixture } from "../../api/team/update-setup-state.fixture";
import { useUpdateSetupState } from "./use-update-setup-state";
describe("useUpdateSetupState", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateSetupState,
    operationId: "updateQuillsSetupState",
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: updateSetupStateFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getSetupState",
      ),
    ],
  });
});
