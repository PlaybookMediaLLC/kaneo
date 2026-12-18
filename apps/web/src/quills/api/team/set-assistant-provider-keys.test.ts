import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { setAssistantProviderKeys } from "./set-assistant-provider-keys";
import { setAssistantProviderKeysFixture } from "./set-assistant-provider-keys.fixture";
describe("setAssistantProviderKeys", () => {
  describeOperationContract({
    operationId: "setQuillsAssistantProviderKeys",
    operation: setAssistantProviderKeys,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { providerName: "value", apiKey: "value" },
    },
    response: setAssistantProviderKeysFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/assistant/provider-keys",
    statuses: [400, 401, 403, 409, 429],
  });
});
