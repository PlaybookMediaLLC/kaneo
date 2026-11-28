import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getUndoSendSettings } from "./get-undo-send-settings";
describe("getUndoSendSettings", () => {
  describeOperationContract({
    operationId: "getQuillsUndoSendSettings",
    operation: getUndoSendSettings,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: { enabled: false, delaySeconds: 5 },
    method: "get",
    path: "/api/quills/workspace_test_1/support/undo-send",
    statuses: [401, 403, 429],
  });
});
