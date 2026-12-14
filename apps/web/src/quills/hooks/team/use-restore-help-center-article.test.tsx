import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { restoreHelpCenterArticleFixture } from "../../api/team/restore-help-center-article.fixture";
import { useRestoreHelpCenterArticle } from "./use-restore-help-center-article";
describe("useRestoreHelpCenterArticle", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRestoreHelpCenterArticle,
    operationId: "restoreQuillsHelpCenterArticle",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
    },
    response: restoreHelpCenterArticleFixture.ok(),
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
    ],
  });
});
