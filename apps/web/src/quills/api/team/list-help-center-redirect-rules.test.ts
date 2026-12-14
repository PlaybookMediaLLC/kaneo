import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listHelpCenterRedirectRules } from "./list-help-center-redirect-rules";
import { listHelpCenterRedirectRulesFixture } from "./list-help-center-redirect-rules.fixture";
describe("listHelpCenterRedirectRules", () => {
  describeOperationContract({
    operationId: "listQuillsHelpCenterRedirectRules",
    operation: listHelpCenterRedirectRules,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listHelpCenterRedirectRulesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/redirect-rules",
    statuses: [401, 403, 429],
  });
});
