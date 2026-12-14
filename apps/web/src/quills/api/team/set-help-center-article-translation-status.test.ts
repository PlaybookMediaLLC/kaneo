import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { setHelpCenterArticleTranslationStatus } from "./set-help-center-article-translation-status";
import { setHelpCenterArticleTranslationStatusFixture } from "./set-help-center-article-translation-status.fixture";
describe("setHelpCenterArticleTranslationStatus", () => {
  describeOperationContract({
    operationId: "setQuillsHelpCenterArticleTranslationStatus",
    operation: setHelpCenterArticleTranslationStatus,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      json: { locale: "en", status: "draft" },
    },
    response: setHelpCenterArticleTranslationStatusFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/help-center/articles/article-id_test_1/translations/status",
    statuses: [401, 403, 404, 429],
  });
});
