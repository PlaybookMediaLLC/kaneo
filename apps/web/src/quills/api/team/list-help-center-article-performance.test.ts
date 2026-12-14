import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listHelpCenterArticlePerformance } from "./list-help-center-article-performance";
import { listHelpCenterArticlePerformanceFixture } from "./list-help-center-article-performance.fixture";
describe("listHelpCenterArticlePerformance", () => {
  describeOperationContract({
    operationId: "listQuillsHelpCenterArticlePerformance",
    operation: listHelpCenterArticlePerformance,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listHelpCenterArticlePerformanceFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/analytics/articles",
    statuses: [401, 403, 429],
  });
});
