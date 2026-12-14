import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { restoreHelpCenterCategory } from "./restore-help-center-category";
import { restoreHelpCenterCategoryFixture } from "./restore-help-center-category.fixture";
describe("restoreHelpCenterCategory", () => {
  describeOperationContract({
    operationId: "restoreQuillsHelpCenterCategory",
    operation: restoreHelpCenterCategory,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
    },
    response: restoreHelpCenterCategoryFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/help-center/categories/category-id_test_1/restore",
    statuses: [401, 403, 404, 409, 429],
  });
});
