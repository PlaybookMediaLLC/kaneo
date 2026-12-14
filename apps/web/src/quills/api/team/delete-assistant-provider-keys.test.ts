import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteAssistantProviderKeys } from "./delete-assistant-provider-keys";
import { deleteAssistantProviderKeysFixture } from "./delete-assistant-provider-keys.fixture";
describe("deleteAssistantProviderKeys", () => {
  describeOperationContract({
    operationId: "deleteQuillsAssistantProviderKeys",
    operation: deleteAssistantProviderKeys,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: deleteAssistantProviderKeysFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/assistant/provider-keys",
    statuses: [401, 403, 429],
  });
});
