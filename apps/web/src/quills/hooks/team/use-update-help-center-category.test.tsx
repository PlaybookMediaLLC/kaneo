import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateHelpCenterCategoryFixture } from "../../api/team/update-help-center-category.fixture";
import { useUpdateHelpCenterCategory } from "./use-update-help-center-category";
describe("useUpdateHelpCenterCategory", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateHelpCenterCategory,
    operationId: "updateQuillsHelpCenterCategory",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
      json: {},
    },
    response: updateHelpCenterCategoryFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterCategories",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getHelpCenterCategory",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterArticles",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getHelpCenterArticle",
      ),
    ],
  });
});
