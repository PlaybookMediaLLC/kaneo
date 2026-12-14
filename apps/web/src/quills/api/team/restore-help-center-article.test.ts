import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { restoreHelpCenterArticle } from "./restore-help-center-article";
import { restoreHelpCenterArticleFixture } from "./restore-help-center-article.fixture";
describe("restoreHelpCenterArticle", () => {
  describeOperationContract({
    operationId: "restoreQuillsHelpCenterArticle",
    operation: restoreHelpCenterArticle,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
    },
    response: restoreHelpCenterArticleFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/help-center/articles/article-id_test_1/restore",
    statuses: [401, 403, 404, 409, 429],
  });
});
