import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { reorderGuidanceRules } from "./reorder-guidance-rules";
import { reorderGuidanceRulesFixture } from "./reorder-guidance-rules.fixture";
describe("reorderGuidanceRules", () => {
  describeOperationContract({
    operationId: "reorderQuillsGuidanceRules",
    operation: reorderGuidanceRules,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { ruleIds: [] },
    },
    response: reorderGuidanceRulesFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/assistant/guidance-rules/order",
    statuses: [401, 403, 404, 409, 429],
  });
});
