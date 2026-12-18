import { describe } from "vite-plus/test";
import { listHelpCenterArticlesFixture } from "../../api/team/list-help-center-articles.fixture";
import { describeHookContract } from "../../test/contracts";
import { useListHelpCenterArticlesInfinite } from "./use-list-help-center-articles-infinite";

describe("useListHelpCenterArticlesInfinite", () => {
  describeHookContract({
    kind: "query",
    hook: useListHelpCenterArticlesInfinite,
    operationId: "listQuillsHelpCenterArticles",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listHelpCenterArticlesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
