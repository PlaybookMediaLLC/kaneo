import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listHelpCenterSearchTermsFixture } from "../../api/team/list-help-center-search-terms.fixture";
import { useListHelpCenterSearchTerms } from "./use-list-help-center-search-terms";
describe("useListHelpCenterSearchTerms", () => {
  describeHookContract({
    kind: "query",
    hook: useListHelpCenterSearchTerms,
    operationId: "listQuillsHelpCenterSearchTerms",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listHelpCenterSearchTermsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
