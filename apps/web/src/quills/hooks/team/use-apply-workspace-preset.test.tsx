import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { applyWorkspacePresetFixture } from "../../api/team/apply-workspace-preset.fixture";
import { useApplyWorkspacePreset } from "./use-apply-workspace-preset";
describe("useApplyWorkspacePreset", () => {
  describeHookContract({
    kind: "mutation",
    hook: useApplyWorkspacePreset,
    operationId: "applyQuillsWorkspacePreset",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { preset: "solo_founder" },
    },
    response: applyWorkspacePresetFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listSettings",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getSetupState",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getFeatureFlagSettings",
      ),
    ],
  });
});
