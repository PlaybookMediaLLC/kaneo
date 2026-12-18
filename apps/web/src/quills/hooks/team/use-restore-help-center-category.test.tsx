import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { restoreHelpCenterCategoryFixture } from "../../api/team/restore-help-center-category.fixture";
import { useRestoreHelpCenterCategory } from "./use-restore-help-center-category";
describe("useRestoreHelpCenterCategory", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRestoreHelpCenterCategory,
    operationId: "restoreQuillsHelpCenterCategory",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
    },
    response: restoreHelpCenterCategoryFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterCategories",
      ),
    ],
  });
});
