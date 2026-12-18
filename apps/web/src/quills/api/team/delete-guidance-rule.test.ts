import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteGuidanceRule } from "./delete-guidance-rule";
import { deleteGuidanceRuleFixture } from "./delete-guidance-rule.fixture";
describe("deleteGuidanceRule", () => {
  describeOperationContract({
    operationId: "deleteQuillsGuidanceRule",
    operation: deleteGuidanceRule,
    request: {
      param: { workspaceId: "workspace_test_1", ruleId: "rule-id_test_1" },
    },
    response: deleteGuidanceRuleFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/assistant/guidance-rules/rule-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
