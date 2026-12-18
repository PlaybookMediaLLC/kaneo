import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateHelpCenterSettingsFixture } from "../../api/team/update-help-center-settings.fixture";
import { useUpdateHelpCenterSettings } from "./use-update-help-center-settings";
describe("useUpdateHelpCenterSettings", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateHelpCenterSettings,
    operationId: "updateQuillsHelpCenterSettings",
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: updateHelpCenterSettingsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getHelpCenterSettings",
      ),
    ],
  });
});
