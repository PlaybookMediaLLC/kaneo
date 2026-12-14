import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { flagHelpCenterArticleStale } from "./flag-help-center-article-stale";
import { flagHelpCenterArticleStaleFixture } from "./flag-help-center-article-stale.fixture";
describe("flagHelpCenterArticleStale", () => {
  describeOperationContract({
    operationId: "flagQuillsHelpCenterArticleStale",
    operation: flagHelpCenterArticleStale,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      json: { reason: "manual" },
    },
    response: flagHelpCenterArticleStaleFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/help-center/articles/article-id_test_1/flag-stale",
    statuses: [401, 403, 404, 429],
  });
});
