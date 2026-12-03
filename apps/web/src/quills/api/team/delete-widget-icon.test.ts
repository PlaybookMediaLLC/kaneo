import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteWidgetIcon } from "./delete-widget-icon";
import { deleteWidgetIconFixture } from "./delete-widget-icon.fixture";
describe("deleteWidgetIcon", () => {
  describeOperationContract({
    operationId: "deleteQuillsWidgetIcon",
    operation: deleteWidgetIcon,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: deleteWidgetIconFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/settings/widget/icon",
    statuses: [401, 403, 429],
  });
});
