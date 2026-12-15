import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { reorderHelpCenterArticlesFixture } from "../../api/team/reorder-help-center-articles.fixture";
import { useReorderHelpCenterArticles } from "./use-reorder-help-center-articles";
describe("useReorderHelpCenterArticles", () => {
  describeHookContract({
    kind: "mutation",
    hook: useReorderHelpCenterArticles,
    operationId: "reorderQuillsHelpCenterArticles",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
      json: { articleIds: [] },
    },
    response: reorderHelpCenterArticlesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterArticles",
      ),
    ],
  });
});
