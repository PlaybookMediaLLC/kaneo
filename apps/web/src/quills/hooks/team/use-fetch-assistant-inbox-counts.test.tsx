import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { fetchAssistantInboxCountsFixture } from "../../api/team/fetch-assistant-inbox-counts.fixture";
import { useFetchAssistantInboxCounts } from "./use-fetch-assistant-inbox-counts";
describe("useFetchAssistantInboxCounts", () => {
  describeHookContract({
    kind: "query",
    hook: useFetchAssistantInboxCounts,
    operationId: "fetchQuillsAssistantInboxCounts",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: fetchAssistantInboxCountsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
