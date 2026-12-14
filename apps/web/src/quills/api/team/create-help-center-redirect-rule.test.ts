import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createHelpCenterRedirectRule } from "./create-help-center-redirect-rule";
import { createHelpCenterRedirectRuleFixture } from "./create-help-center-redirect-rule.fixture";
describe("createHelpCenterRedirectRule", () => {
  describeOperationContract({
    operationId: "createQuillsHelpCenterRedirectRule",
    operation: createHelpCenterRedirectRule,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        path: "value",
        targetType: "article",
        targetId: "target_id_test_1",
      },
    },
    response: createHelpCenterRedirectRuleFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/help-center/redirect-rules",
    statuses: [401, 403, 404, 409, 429],
  });
});
