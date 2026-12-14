import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteHelpCenterArticle } from "./delete-help-center-article";
import { deleteHelpCenterArticleFixture } from "./delete-help-center-article.fixture";
describe("deleteHelpCenterArticle", () => {
  describeOperationContract({
    operationId: "deleteQuillsHelpCenterArticle",
    operation: deleteHelpCenterArticle,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
    },
    response: deleteHelpCenterArticleFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/help-center/articles/article-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
