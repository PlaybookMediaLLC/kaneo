import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { setAssistantProviderKeysFixture } from "../../api/team/set-assistant-provider-keys.fixture";
import { useSetAssistantProviderKeys } from "./use-set-assistant-provider-keys";
describe("useSetAssistantProviderKeys", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSetAssistantProviderKeys,
    operationId: "setQuillsAssistantProviderKeys",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { providerName: "value", apiKey: "value" },
    },
    response: setAssistantProviderKeysFixture.ok(),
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
