import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { markHelpCenterArticleReviewed } from "./mark-help-center-article-reviewed";
import { markHelpCenterArticleReviewedFixture } from "./mark-help-center-article-reviewed.fixture";
describe("markHelpCenterArticleReviewed", () => {
  describeOperationContract({
    operationId: "markQuillsHelpCenterArticleReviewed",
    operation: markHelpCenterArticleReviewed,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      json: { nextReviewDays: 1 },
    },
    response: markHelpCenterArticleReviewedFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/help-center/articles/article-id_test_1/mark-reviewed",
    statuses: [401, 403, 404, 429],
  });
});
