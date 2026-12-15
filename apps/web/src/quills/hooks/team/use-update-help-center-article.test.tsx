import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateHelpCenterArticleFixture } from "../../api/team/update-help-center-article.fixture";
import { useUpdateHelpCenterArticle } from "./use-update-help-center-article";
describe("useUpdateHelpCenterArticle", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateHelpCenterArticle,
    operationId: "updateQuillsHelpCenterArticle",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      json: {},
    },
    response: updateHelpCenterArticleFixture.ok(),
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
        "getHelpCenterArticle",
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
        "getSetupState",
      ),
    ],
  });
});
