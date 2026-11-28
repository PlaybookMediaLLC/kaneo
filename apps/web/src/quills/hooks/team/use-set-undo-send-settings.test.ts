import { quillsOperationKey } from "../../api/keys";
import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { useSetUndoSendSettings } from "./use-set-undo-send-settings";
describe("useSetUndoSendSettings", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSetUndoSendSettings,
    operationId: "setQuillsUndoSendSettings",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { enabled: false, delaySeconds: 5 },
    },
    response: { enabled: false, delaySeconds: 5 },
    viewer: { kind: "user", id: "user_test_1" },
    takesViewer: true,
    invalidates: ["getUndoSendSettings"].map((operation) =>
      quillsOperationKey(
        "workspace_test_1",
        { kind: "user", id: "user_test_1" },
        "team",
        operation,
      ),
    ),
  });
});
