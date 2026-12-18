import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { markHelpCenterArticleReviewedFixture } from "../../api/team/mark-help-center-article-reviewed.fixture";
import { useMarkHelpCenterArticleReviewed } from "./use-mark-help-center-article-reviewed";
describe("useMarkHelpCenterArticleReviewed", () => {
  describeHookContract({
    kind: "mutation",
    hook: useMarkHelpCenterArticleReviewed,
    operationId: "markQuillsHelpCenterArticleReviewed",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      json: { nextReviewDays: 1 },
    },
    response: markHelpCenterArticleReviewedFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterReviewQueue",
      ),
    ],
  });
});
