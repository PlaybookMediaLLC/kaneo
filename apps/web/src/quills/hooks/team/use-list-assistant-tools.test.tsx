import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listAssistantToolsFixture } from "../../api/team/list-assistant-tools.fixture";
import { useListAssistantTools } from "./use-list-assistant-tools";
describe("useListAssistantTools", () => {
  describeHookContract({
    kind: "query",
    hook: useListAssistantTools,
    operationId: "listQuillsAssistantTools",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listAssistantToolsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
