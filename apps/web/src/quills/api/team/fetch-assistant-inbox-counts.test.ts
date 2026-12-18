import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { fetchAssistantInboxCounts } from "./fetch-assistant-inbox-counts";
import { fetchAssistantInboxCountsFixture } from "./fetch-assistant-inbox-counts.fixture";
describe("fetchAssistantInboxCounts", () => {
  describeOperationContract({
    operationId: "fetchQuillsAssistantInboxCounts",
    operation: fetchAssistantInboxCounts,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: fetchAssistantInboxCountsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/inbox/assistant-counts",
    statuses: [401, 403, 429],
  });
});
