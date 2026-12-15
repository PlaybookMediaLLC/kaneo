import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { saveHelpCenterCategoryTranslationFixture } from "../../api/team/save-help-center-category-translation.fixture";
import { useSaveHelpCenterCategoryTranslation } from "./use-save-help-center-category-translation";
describe("useSaveHelpCenterCategoryTranslation", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSaveHelpCenterCategoryTranslation,
    operationId: "saveQuillsHelpCenterCategoryTranslation",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
      json: { locale: "en", name: "value" },
    },
    response: saveHelpCenterCategoryTranslationFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterCategoryTranslations",
      ),
    ],
  });
});
