import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { reorderHelpCenterCategoriesFixture } from "../../api/team/reorder-help-center-categories.fixture";
import { useReorderHelpCenterCategories } from "./use-reorder-help-center-categories";
describe("useReorderHelpCenterCategories", () => {
  describeHookContract({
    kind: "mutation",
    hook: useReorderHelpCenterCategories,
    operationId: "reorderQuillsHelpCenterCategories",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { parentId: null, categoryIds: [] },
    },
    response: reorderHelpCenterCategoriesFixture.ok(),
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
