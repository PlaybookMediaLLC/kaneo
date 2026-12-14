import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createHelpCenterArticle } from "./create-help-center-article";
import { createHelpCenterArticleFixture } from "./create-help-center-article.fixture";
describe("createHelpCenterArticle", () => {
  describeOperationContract({
    operationId: "createQuillsHelpCenterArticle",
    operation: createHelpCenterArticle,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { title: "value", content: "value" },
    },
    response: createHelpCenterArticleFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/help-center/articles",
    statuses: [401, 403, 404, 409, 429],
  });
});
