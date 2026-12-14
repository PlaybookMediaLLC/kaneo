import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listAssistantDeclineTopics } from "./list-assistant-decline-topics";
import { listAssistantDeclineTopicsFixture } from "./list-assistant-decline-topics.fixture";
describe("listAssistantDeclineTopics", () => {
  describeOperationContract({
    operationId: "listQuillsAssistantDeclineTopics",
    operation: listAssistantDeclineTopics,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listAssistantDeclineTopicsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/decline-topics",
    statuses: [401, 403, 429],
  });
});
