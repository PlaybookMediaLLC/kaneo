import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listAssistantPendingActions } from "./list-assistant-pending-actions";
import { listAssistantPendingActionsFixture } from "./list-assistant-pending-actions.fixture";
describe("listAssistantPendingActions", () => {
  describeOperationContract({
    operationId: "listQuillsAssistantPendingActions",
    operation: listAssistantPendingActions,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listAssistantPendingActionsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/pending-actions",
    statuses: [401, 403, 429],
  });
});
