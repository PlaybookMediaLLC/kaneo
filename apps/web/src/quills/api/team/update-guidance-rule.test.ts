import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateGuidanceRule } from "./update-guidance-rule";
import { updateGuidanceRuleFixture } from "./update-guidance-rule.fixture";
describe("updateGuidanceRule", () => {
  describeOperationContract({
    operationId: "updateQuillsGuidanceRule",
    operation: updateGuidanceRule,
    request: {
      param: { workspaceId: "workspace_test_1", ruleId: "rule-id_test_1" },
      json: {},
    },
    response: updateGuidanceRuleFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/assistant/guidance-rules/rule-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
