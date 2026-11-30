import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { setUndoSendSettings } from "./set-undo-send-settings";
describe("setUndoSendSettings", () => {
  describeOperationContract({
    operationId: "setQuillsUndoSendSettings",
    operation: setUndoSendSettings,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { enabled: false, delaySeconds: 5 },
    },
    response: { enabled: false, delaySeconds: 5 },
    method: "put",
    path: "/api/quills/workspace_test_1/support/undo-send",
    statuses: [401, 403, 429],
  });
});
