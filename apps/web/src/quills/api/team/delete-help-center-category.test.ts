import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteHelpCenterCategory } from "./delete-help-center-category";
import { deleteHelpCenterCategoryFixture } from "./delete-help-center-category.fixture";
describe("deleteHelpCenterCategory", () => {
  describeOperationContract({
    operationId: "deleteQuillsHelpCenterCategory",
    operation: deleteHelpCenterCategory,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
    },
    response: deleteHelpCenterCategoryFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/help-center/categories/category-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
