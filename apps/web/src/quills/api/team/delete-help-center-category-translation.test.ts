import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteHelpCenterCategoryTranslation } from "./delete-help-center-category-translation";
import { deleteHelpCenterCategoryTranslationFixture } from "./delete-help-center-category-translation.fixture";
describe("deleteHelpCenterCategoryTranslation", () => {
  describeOperationContract({
    operationId: "deleteQuillsHelpCenterCategoryTranslation",
    operation: deleteHelpCenterCategoryTranslation,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
      query: { locale: "en" },
    },
    response: deleteHelpCenterCategoryTranslationFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/help-center/categories/category-id_test_1/translations",
    statuses: [401, 403, 404, 429],
  });
});
