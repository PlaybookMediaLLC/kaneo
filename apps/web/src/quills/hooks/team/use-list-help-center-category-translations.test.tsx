import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listHelpCenterCategoryTranslationsFixture } from "../../api/team/list-help-center-category-translations.fixture";
import { useListHelpCenterCategoryTranslations } from "./use-list-help-center-category-translations";
describe("useListHelpCenterCategoryTranslations", () => {
  describeHookContract({
    kind: "query",
    hook: useListHelpCenterCategoryTranslations,
    operationId: "listQuillsHelpCenterCategoryTranslations",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", categoryId: "category-id_test_1" },
    },
    response: listHelpCenterCategoryTranslationsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
