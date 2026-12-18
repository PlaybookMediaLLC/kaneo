import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { setHelpCenterArticleTranslationStatusFixture } from "../../api/team/set-help-center-article-translation-status.fixture";
import { useSetHelpCenterArticleTranslationStatus } from "./use-set-help-center-article-translation-status";
describe("useSetHelpCenterArticleTranslationStatus", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSetHelpCenterArticleTranslationStatus,
    operationId: "setQuillsHelpCenterArticleTranslationStatus",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      json: { locale: "en", status: "draft" },
    },
    response: setHelpCenterArticleTranslationStatusFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterArticleTranslations",
      ),
    ],
  });
});
