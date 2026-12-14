import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getStatusSettings } from "./get-status-settings";
import { getStatusSettingsFixture } from "./get-status-settings.fixture";
describe("getStatusSettings", () => {
  describeOperationContract({
    operationId: "getQuillsStatusSettings",
    operation: getStatusSettings,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getStatusSettingsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/status/settings",
    statuses: [401, 403, 429],
  });
});
