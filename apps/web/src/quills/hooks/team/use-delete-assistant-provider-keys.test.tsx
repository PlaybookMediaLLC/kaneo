import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteAssistantProviderKeysFixture } from "../../api/team/delete-assistant-provider-keys.fixture";
import { useDeleteAssistantProviderKeys } from "./use-delete-assistant-provider-keys";
describe("useDeleteAssistantProviderKeys", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteAssistantProviderKeys,
    operationId: "deleteQuillsAssistantProviderKeys",
    request: { param: { workspaceId: "workspace_test_1" } },
    response: deleteAssistantProviderKeysFixture.ok(),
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
