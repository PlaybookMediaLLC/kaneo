import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listAssistantDeclineTopicsFixture } from "../../api/team/list-assistant-decline-topics.fixture";
import { useListAssistantDeclineTopics } from "./use-list-assistant-decline-topics";
describe("useListAssistantDeclineTopics", () => {
  describeHookContract({
    kind: "query",
    hook: useListAssistantDeclineTopics,
    operationId: "listQuillsAssistantDeclineTopics",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listAssistantDeclineTopicsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
