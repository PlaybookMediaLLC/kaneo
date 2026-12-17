import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getCsatSettingsFixture } from "../../api/team/get-csat-settings.fixture";
import { useGetCsatSettings } from "./use-get-csat-settings";
describe("useGetCsatSettings", () => {
  describeHookContract({
    kind: "query",
    hook: useGetCsatSettings,
    operationId: "getQuillsCsatSettings",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getCsatSettingsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
