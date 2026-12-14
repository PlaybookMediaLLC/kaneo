import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createGuidanceRule } from "./create-guidance-rule";
import { createGuidanceRuleFixture } from "./create-guidance-rule.fixture";
describe("createGuidanceRule", () => {
  describeOperationContract({
    operationId: "createQuillsGuidanceRule",
    operation: createGuidanceRule,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", instruction: "value", agent: "agent" },
    },
    response: createGuidanceRuleFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/guidance-rules",
    statuses: [401, 403, 409, 429],
  });
});
