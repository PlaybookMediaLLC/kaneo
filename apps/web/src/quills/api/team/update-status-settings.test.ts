import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateStatusSettings } from "./update-status-settings";
import { updateStatusSettingsFixture } from "./update-status-settings.fixture";
describe("updateStatusSettings", () => {
  describeOperationContract({
    operationId: "updateQuillsStatusSettings",
    operation: updateStatusSettings,
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: updateStatusSettingsFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/status/settings",
    statuses: [401, 403, 404, 409, 429],
  });
});
