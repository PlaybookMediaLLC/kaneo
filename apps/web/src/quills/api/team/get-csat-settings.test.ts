import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getCsatSettings } from "./get-csat-settings";
import { getCsatSettingsFixture } from "./get-csat-settings.fixture";
describe("getCsatSettings", () => {
  describeOperationContract({
    operationId: "getQuillsCsatSettings",
    operation: getCsatSettings,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getCsatSettingsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/support/csat-settings",
    statuses: [401, 403, 429],
  });
});
