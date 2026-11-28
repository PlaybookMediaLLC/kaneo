import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { useGetUndoSendSettings } from "./use-get-undo-send-settings";
describe("useGetUndoSendSettings", () => {
  describeHookContract({
    kind: "query",
    hook: useGetUndoSendSettings,
    operationId: "getQuillsUndoSendSettings",
    request: { param: { workspaceId: "workspace_test_1" } },
    response: { enabled: false, delaySeconds: 5 },
    viewer: { kind: "user", id: "user_test_1" },
    emptyRequest: { param: { workspaceId: "" } },
  });
});
