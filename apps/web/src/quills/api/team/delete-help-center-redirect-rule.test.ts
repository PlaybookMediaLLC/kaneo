import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteHelpCenterRedirectRule } from "./delete-help-center-redirect-rule";
import { deleteHelpCenterRedirectRuleFixture } from "./delete-help-center-redirect-rule.fixture";
describe("deleteHelpCenterRedirectRule", () => {
  describeOperationContract({
    operationId: "deleteQuillsHelpCenterRedirectRule",
    operation: deleteHelpCenterRedirectRule,
    request: {
      param: { workspaceId: "workspace_test_1", ruleId: "rule-id_test_1" },
    },
    response: deleteHelpCenterRedirectRuleFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/help-center/redirect-rules/rule-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
