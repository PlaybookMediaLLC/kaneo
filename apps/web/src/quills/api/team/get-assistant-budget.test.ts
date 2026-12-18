import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getAssistantBudget } from "./get-assistant-budget";
import { getAssistantBudgetFixture } from "./get-assistant-budget.fixture";
describe("getAssistantBudget", () => {
  describeOperationContract({
    operationId: "getQuillsAssistantBudget",
    operation: getAssistantBudget,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getAssistantBudgetFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/budget",
    statuses: [401, 403, 429],
  });
});
