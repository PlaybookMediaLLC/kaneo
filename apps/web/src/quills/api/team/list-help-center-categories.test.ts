import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listHelpCenterCategories } from "./list-help-center-categories";
import { listHelpCenterCategoriesFixture } from "./list-help-center-categories.fixture";
describe("listHelpCenterCategories", () => {
  describeOperationContract({
    operationId: "listQuillsHelpCenterCategories",
    operation: listHelpCenterCategories,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listHelpCenterCategoriesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/categories",
    statuses: [401, 403, 429],
  });
});
