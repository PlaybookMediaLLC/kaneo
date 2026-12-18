import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteHelpCenterArticleFixture } from "../../api/team/delete-help-center-article.fixture";
import { useDeleteHelpCenterArticle } from "./use-delete-help-center-article";
describe("useDeleteHelpCenterArticle", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteHelpCenterArticle,
    operationId: "deleteQuillsHelpCenterArticle",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
    },
    response: deleteHelpCenterArticleFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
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
        "listHelpCenterCategories",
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
