import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { reorderHelpCenterArticles } from "./reorder-help-center-articles";
import { reorderHelpCenterArticlesFixture } from "./reorder-help-center-articles.fixture";
describe("reorderHelpCenterArticles", () => {
  describeOperationContract({
    operationId: "reorderQuillsHelpCenterArticles",
    operation: reorderHelpCenterArticles,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
      json: { articleIds: [] },
    },
    response: reorderHelpCenterArticlesFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/help-center/categories/category-id_test_1/articles/order",
    statuses: [401, 403, 404, 409, 429],
  });
});
