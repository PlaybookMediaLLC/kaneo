import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listHelpCenterArticleTranslations } from "./list-help-center-article-translations";
import { listHelpCenterArticleTranslationsFixture } from "./list-help-center-article-translations.fixture";
describe("listHelpCenterArticleTranslations", () => {
  describeOperationContract({
    operationId: "listQuillsHelpCenterArticleTranslations",
    operation: listHelpCenterArticleTranslations,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
    },
    response: listHelpCenterArticleTranslationsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/articles/article-id_test_1/translations",
    statuses: [401, 403, 404, 429],
  });
});
