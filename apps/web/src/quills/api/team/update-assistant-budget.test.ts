import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateAssistantBudget } from "./update-assistant-budget";
import { updateAssistantBudgetFixture } from "./update-assistant-budget.fixture";
describe("updateAssistantBudget", () => {
  describeOperationContract({
    operationId: "updateQuillsAssistantBudget",
    operation: updateAssistantBudget,
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: updateAssistantBudgetFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/assistant/budget",
    statuses: [401, 403, 429],
  });
});
