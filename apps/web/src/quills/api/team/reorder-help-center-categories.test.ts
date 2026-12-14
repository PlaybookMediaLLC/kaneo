import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { reorderHelpCenterCategories } from "./reorder-help-center-categories";
import { reorderHelpCenterCategoriesFixture } from "./reorder-help-center-categories.fixture";
describe("reorderHelpCenterCategories", () => {
  describeOperationContract({
    operationId: "reorderQuillsHelpCenterCategories",
    operation: reorderHelpCenterCategories,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { parentId: null, categoryIds: [] },
    },
    response: reorderHelpCenterCategoriesFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/help-center/categories/order",
    statuses: [401, 403, 404, 409, 429],
  });
});
