import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { setCsatSettingsFixture } from "../../api/team/set-csat-settings.fixture";
import { useSetCsatSettings } from "./use-set-csat-settings";
describe("useSetCsatSettings", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSetCsatSettings,
    operationId: "setQuillsCsatSettings",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: setCsatSettingsFixture.ok(),
    },
    response: setCsatSettingsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getCsatSettings",
      ),
    ],
  });
});
