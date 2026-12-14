import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteHelpCenterArticleTranslation } from "./delete-help-center-article-translation";
import { deleteHelpCenterArticleTranslationFixture } from "./delete-help-center-article-translation.fixture";
describe("deleteHelpCenterArticleTranslation", () => {
  describeOperationContract({
    operationId: "deleteQuillsHelpCenterArticleTranslation",
    operation: deleteHelpCenterArticleTranslation,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      query: { locale: "en" },
    },
    response: deleteHelpCenterArticleTranslationFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/help-center/articles/article-id_test_1/translations",
    statuses: [401, 403, 404, 429],
  });
});
