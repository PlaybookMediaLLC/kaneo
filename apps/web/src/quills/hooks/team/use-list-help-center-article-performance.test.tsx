import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listHelpCenterArticlePerformanceFixture } from "../../api/team/list-help-center-article-performance.fixture";
import { useListHelpCenterArticlePerformance } from "./use-list-help-center-article-performance";
describe("useListHelpCenterArticlePerformance", () => {
  describeHookContract({
    kind: "query",
    hook: useListHelpCenterArticlePerformance,
    operationId: "listQuillsHelpCenterArticlePerformance",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listHelpCenterArticlePerformanceFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
