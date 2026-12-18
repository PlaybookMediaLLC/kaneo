import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listHelpCenterArticlesFixture } from "../../api/team/list-help-center-articles.fixture";
import { useListHelpCenterArticles } from "./use-list-help-center-articles";
describe("useListHelpCenterArticles", () => {
  describeHookContract({
    kind: "query",
    hook: useListHelpCenterArticles,
    operationId: "listQuillsHelpCenterArticles",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listHelpCenterArticlesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
