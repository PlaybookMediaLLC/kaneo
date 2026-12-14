import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listHelpCenterRedirectRulesFixture } from "../../api/team/list-help-center-redirect-rules.fixture";
import { useListHelpCenterRedirectRules } from "./use-list-help-center-redirect-rules";
describe("useListHelpCenterRedirectRules", () => {
  describeHookContract({
    kind: "query",
    hook: useListHelpCenterRedirectRules,
    operationId: "listQuillsHelpCenterRedirectRules",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listHelpCenterRedirectRulesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
