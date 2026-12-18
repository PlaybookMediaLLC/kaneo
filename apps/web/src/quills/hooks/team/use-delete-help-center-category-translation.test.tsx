import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteHelpCenterCategoryTranslationFixture } from "../../api/team/delete-help-center-category-translation.fixture";
import { useDeleteHelpCenterCategoryTranslation } from "./use-delete-help-center-category-translation";
describe("useDeleteHelpCenterCategoryTranslation", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteHelpCenterCategoryTranslation,
    operationId: "deleteQuillsHelpCenterCategoryTranslation",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
      query: { locale: "en" },
    },
    response: deleteHelpCenterCategoryTranslationFixture.ok(),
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
