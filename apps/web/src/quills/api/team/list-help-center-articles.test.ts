import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listHelpCenterArticles } from "./list-help-center-articles";
import { listHelpCenterArticlesFixture } from "./list-help-center-articles.fixture";
describe("listHelpCenterArticles", () => {
  describeOperationContract({
    operationId: "listQuillsHelpCenterArticles",
    operation: listHelpCenterArticles,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listHelpCenterArticlesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/articles",
    statuses: [401, 403, 404, 429],
  });
});
