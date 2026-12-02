import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { saveWidgetIconKey } from "./save-widget-icon-key";
import { saveWidgetIconKeyFixture } from "./save-widget-icon-key.fixture";
describe("saveWidgetIconKey", () => {
  describeOperationContract({
    operationId: "saveQuillsWidgetIconKey",
    operation: saveWidgetIconKey,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { key: "value", contentType: "value", size: 0 },
    },
    response: saveWidgetIconKeyFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/settings/widget/icon",
    statuses: [401, 403, 404, 429],
  });
});
