import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listGuidanceRules } from "./list-guidance-rules";
import { listGuidanceRulesFixture } from "./list-guidance-rules.fixture";
describe("listGuidanceRules", () => {
  describeOperationContract({
    operationId: "listQuillsGuidanceRules",
    operation: listGuidanceRules,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listGuidanceRulesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/guidance-rules",
    statuses: [401, 403, 429],
  });
});
