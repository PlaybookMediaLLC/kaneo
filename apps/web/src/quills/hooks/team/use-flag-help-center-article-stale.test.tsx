import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { flagHelpCenterArticleStaleFixture } from "../../api/team/flag-help-center-article-stale.fixture";
import { useFlagHelpCenterArticleStale } from "./use-flag-help-center-article-stale";
describe("useFlagHelpCenterArticleStale", () => {
  describeHookContract({
    kind: "mutation",
    hook: useFlagHelpCenterArticleStale,
    operationId: "flagQuillsHelpCenterArticleStale",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      json: { reason: "manual" },
    },
    response: flagHelpCenterArticleStaleFixture.ok(),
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
