import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteHelpCenterCategoryFixture } from "../../api/team/delete-help-center-category.fixture";
import { useDeleteHelpCenterCategory } from "./use-delete-help-center-category";
describe("useDeleteHelpCenterCategory", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteHelpCenterCategory,
    operationId: "deleteQuillsHelpCenterCategory",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
    },
    response: deleteHelpCenterCategoryFixture.ok(),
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
        "listHelpCenterArticles",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterRedirectRules",
      ),
    ],
  });
});
