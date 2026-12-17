import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { setCsatSettings } from "./set-csat-settings";
import { setCsatSettingsFixture } from "./set-csat-settings.fixture";
describe("setCsatSettings", () => {
  describeOperationContract({
    operationId: "setQuillsCsatSettings",
    operation: setCsatSettings,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: setCsatSettingsFixture.ok(),
    },
    response: setCsatSettingsFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/support/csat-settings",
    statuses: [401, 403, 429],
  });
});
