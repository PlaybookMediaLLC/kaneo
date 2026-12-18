import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getStatusSettingsFixture } from "../../api/team/get-status-settings.fixture";
import { useGetStatusSettings } from "./use-get-status-settings";
describe("useGetStatusSettings", () => {
  describeHookContract({
    kind: "query",
    hook: useGetStatusSettings,
    operationId: "getQuillsStatusSettings",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getStatusSettingsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
