import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateAssistantBudgetFixture } from "../../api/team/update-assistant-budget.fixture";
import { useUpdateAssistantBudget } from "./use-update-assistant-budget";
describe("useUpdateAssistantBudget", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateAssistantBudget,
    operationId: "updateQuillsAssistantBudget",
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: updateAssistantBudgetFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getAssistantBudget",
      ),
    ],
  });
});
