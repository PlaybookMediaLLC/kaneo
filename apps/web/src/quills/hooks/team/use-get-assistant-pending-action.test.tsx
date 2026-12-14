import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getAssistantPendingActionFixture } from "../../api/team/get-assistant-pending-action.fixture";
import { useGetAssistantPendingAction } from "./use-get-assistant-pending-action";
describe("useGetAssistantPendingAction", () => {
  describeHookContract({
    kind: "query",
    hook: useGetAssistantPendingAction,
    operationId: "getQuillsAssistantPendingAction",
    request: {
      param: { workspaceId: "workspace_test_1", actionId: "action-id_test_1" },
    },
    emptyRequest: { param: { workspaceId: "", actionId: "action-id_test_1" } },
    response: getAssistantPendingActionFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
