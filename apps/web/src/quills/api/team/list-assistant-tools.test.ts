import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listAssistantTools } from "./list-assistant-tools";
import { listAssistantToolsFixture } from "./list-assistant-tools.fixture";
describe("listAssistantTools", () => {
  describeOperationContract({
    operationId: "listQuillsAssistantTools",
    operation: listAssistantTools,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listAssistantToolsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/tools",
    statuses: [401, 403, 429],
  });
});
