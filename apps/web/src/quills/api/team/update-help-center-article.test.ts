import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateHelpCenterArticle } from "./update-help-center-article";
import { updateHelpCenterArticleFixture } from "./update-help-center-article.fixture";
describe("updateHelpCenterArticle", () => {
  describeOperationContract({
    operationId: "updateQuillsHelpCenterArticle",
    operation: updateHelpCenterArticle,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      json: {},
    },
    response: updateHelpCenterArticleFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/help-center/articles/article-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
