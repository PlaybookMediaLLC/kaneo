import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getHelpCenterArticleFixture } from "../../api/team/get-help-center-article.fixture";
import { useGetHelpCenterArticle } from "./use-get-help-center-article";
describe("useGetHelpCenterArticle", () => {
  describeHookContract({
    kind: "query",
    hook: useGetHelpCenterArticle,
    operationId: "getQuillsHelpCenterArticle",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", articleId: "article-id_test_1" },
    },
    response: getHelpCenterArticleFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
