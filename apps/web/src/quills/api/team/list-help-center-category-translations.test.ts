import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listHelpCenterCategoryTranslations } from "./list-help-center-category-translations";
import { listHelpCenterCategoryTranslationsFixture } from "./list-help-center-category-translations.fixture";
describe("listHelpCenterCategoryTranslations", () => {
  describeOperationContract({
    operationId: "listQuillsHelpCenterCategoryTranslations",
    operation: listHelpCenterCategoryTranslations,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
    },
    response: listHelpCenterCategoryTranslationsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/categories/category-id_test_1/translations",
    statuses: [401, 403, 404, 429],
  });
});
