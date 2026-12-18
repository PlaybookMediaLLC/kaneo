import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { saveHelpCenterArticleTranslationFixture } from "../../api/team/save-help-center-article-translation.fixture";
import { useSaveHelpCenterArticleTranslation } from "./use-save-help-center-article-translation";
describe("useSaveHelpCenterArticleTranslation", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSaveHelpCenterArticleTranslation,
    operationId: "saveQuillsHelpCenterArticleTranslation",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      json: { locale: "en", title: "value", content: "value" },
    },
    response: saveHelpCenterArticleTranslationFixture.ok(),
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
