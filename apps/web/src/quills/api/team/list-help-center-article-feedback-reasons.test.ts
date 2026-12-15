import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listHelpCenterArticleFeedbackReasons } from "./list-help-center-article-feedback-reasons";
import { listHelpCenterArticleFeedbackReasonsFixture } from "./list-help-center-article-feedback-reasons.fixture";
describe("listHelpCenterArticleFeedbackReasons", () => {
  describeOperationContract({
    operationId: "listQuillsHelpCenterArticleFeedbackReasons",
    operation: listHelpCenterArticleFeedbackReasons,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
    },
    response: listHelpCenterArticleFeedbackReasonsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/articles/article-id_test_1/feedback-reasons",
    statuses: [401, 403, 404, 429],
  });
});
