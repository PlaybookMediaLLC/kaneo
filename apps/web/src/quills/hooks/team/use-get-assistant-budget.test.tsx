import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getAssistantBudgetFixture } from "../../api/team/get-assistant-budget.fixture";
import { useGetAssistantBudget } from "./use-get-assistant-budget";
describe("useGetAssistantBudget", () => {
  describeHookContract({
    kind: "query",
    hook: useGetAssistantBudget,
    operationId: "getQuillsAssistantBudget",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getAssistantBudgetFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
