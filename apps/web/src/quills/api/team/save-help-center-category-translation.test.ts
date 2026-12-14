import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { saveHelpCenterCategoryTranslation } from "./save-help-center-category-translation";
import { saveHelpCenterCategoryTranslationFixture } from "./save-help-center-category-translation.fixture";
describe("saveHelpCenterCategoryTranslation", () => {
  describeOperationContract({
    operationId: "saveQuillsHelpCenterCategoryTranslation",
    operation: saveHelpCenterCategoryTranslation,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
      json: { locale: "en", name: "value" },
    },
    response: saveHelpCenterCategoryTranslationFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/help-center/categories/category-id_test_1/translations",
    statuses: [401, 403, 404, 429],
  });
});
