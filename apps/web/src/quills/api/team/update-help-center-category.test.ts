import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateHelpCenterCategory } from "./update-help-center-category";
import { updateHelpCenterCategoryFixture } from "./update-help-center-category.fixture";
describe("updateHelpCenterCategory", () => {
  describeOperationContract({
    operationId: "updateQuillsHelpCenterCategory",
    operation: updateHelpCenterCategory,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
      json: {},
    },
    response: updateHelpCenterCategoryFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/help-center/categories/category-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
