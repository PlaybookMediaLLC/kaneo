import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateStatusSettingsFixture } from "../../api/team/update-status-settings.fixture";
import { useUpdateStatusSettings } from "./use-update-status-settings";
describe("useUpdateStatusSettings", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateStatusSettings,
    operationId: "updateQuillsStatusSettings",
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: updateStatusSettingsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getStatusSettings",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getStatusSummary",
      ),
    ],
  });
});
