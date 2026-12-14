import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getHelpCenterArticle } from "./get-help-center-article";
import { getHelpCenterArticleFixture } from "./get-help-center-article.fixture";
describe("getHelpCenterArticle", () => {
  describeOperationContract({
    operationId: "getQuillsHelpCenterArticle",
    operation: getHelpCenterArticle,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
    },
    response: getHelpCenterArticleFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/articles/article-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
