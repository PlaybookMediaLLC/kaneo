import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listHelpCenterArticleFeedbackReasonsFixture } from "../../api/team/list-help-center-article-feedback-reasons.fixture";
import { useListHelpCenterArticleFeedbackReasons } from "./use-list-help-center-article-feedback-reasons";
describe("useListHelpCenterArticleFeedbackReasons", () => {
  describeHookContract({
    kind: "query",
    hook: useListHelpCenterArticleFeedbackReasons,
    operationId: "listQuillsHelpCenterArticleFeedbackReasons",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", articleId: "article-id_test_1" },
    },
    response: listHelpCenterArticleFeedbackReasonsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
