import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listHelpCenterSearchSynonymsFixture } from "../../api/team/list-help-center-search-synonyms.fixture";
import { useListHelpCenterSearchSynonyms } from "./use-list-help-center-search-synonyms";
describe("useListHelpCenterSearchSynonyms", () => {
  describeHookContract({
    kind: "query",
    hook: useListHelpCenterSearchSynonyms,
    operationId: "listQuillsHelpCenterSearchSynonyms",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listHelpCenterSearchSynonymsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
