import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listAssistantPendingActionsFixture } from "../../api/team/list-assistant-pending-actions.fixture";
import { useListAssistantPendingActions } from "./use-list-assistant-pending-actions";
describe("useListAssistantPendingActions", () => {
  describeHookContract({
    kind: "query",
    hook: useListAssistantPendingActions,
    operationId: "listQuillsAssistantPendingActions",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listAssistantPendingActionsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
