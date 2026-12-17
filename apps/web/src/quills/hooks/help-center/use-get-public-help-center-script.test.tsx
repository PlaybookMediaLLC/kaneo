import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getPublicHelpCenterScriptFixture } from "../../api/help-center/get-public-help-center-script.fixture";
import { useGetPublicHelpCenterScript } from "./use-get-public-help-center-script";
describe("useGetPublicHelpCenterScript", () => {
  describeHookContract({
    kind: "query",
    hook: useGetPublicHelpCenterScript,
    operationId: "getQuillsPublicHelpCenterScript",
    request: { param: { workspace: "workspace_test_1" } },
    emptyRequest: { param: { workspace: "" } },
    response: getPublicHelpCenterScriptFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
