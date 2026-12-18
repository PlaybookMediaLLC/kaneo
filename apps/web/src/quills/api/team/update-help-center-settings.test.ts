import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateHelpCenterSettings } from "./update-help-center-settings";
import { updateHelpCenterSettingsFixture } from "./update-help-center-settings.fixture";
describe("updateHelpCenterSettings", () => {
  describeOperationContract({
    operationId: "updateQuillsHelpCenterSettings",
    operation: updateHelpCenterSettings,
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: updateHelpCenterSettingsFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/help-center/settings",
    statuses: [401, 403, 409, 429],
  });
});
