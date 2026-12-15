import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getHelpCenterCategory } from "./get-help-center-category";
import { getHelpCenterCategoryFixture } from "./get-help-center-category.fixture";
describe("getHelpCenterCategory", () => {
  describeOperationContract({
    operationId: "getQuillsHelpCenterCategory",
    operation: getHelpCenterCategory,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
    },
    response: getHelpCenterCategoryFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/categories/category-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
