import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { requestArticleTranslation } from "./request-article-translation";
import { requestArticleTranslationFixture } from "./request-article-translation.fixture";
describe("requestArticleTranslation", () => {
  describeOperationContract({
    operationId: "requestQuillsArticleTranslation",
    operation: requestArticleTranslation,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      json: { locale: "en" },
    },
    response: requestArticleTranslationFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/help-center/articles/article-id_test_1/auto-translate",
    statuses: [401, 403, 404, 409, 429],
  });
});
