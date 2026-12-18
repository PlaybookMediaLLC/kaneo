import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { saveHelpCenterArticleTranslation } from "./save-help-center-article-translation";
import { saveHelpCenterArticleTranslationFixture } from "./save-help-center-article-translation.fixture";
describe("saveHelpCenterArticleTranslation", () => {
  describeOperationContract({
    operationId: "saveQuillsHelpCenterArticleTranslation",
    operation: saveHelpCenterArticleTranslation,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      json: { locale: "en", title: "value", content: "value" },
    },
    response: saveHelpCenterArticleTranslationFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/help-center/articles/article-id_test_1/translations",
    statuses: [401, 403, 404, 429],
  });
});
