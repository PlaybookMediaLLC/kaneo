import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteHelpCenterArticleTranslationFixture } from "../../api/team/delete-help-center-article-translation.fixture";
import { useDeleteHelpCenterArticleTranslation } from "./use-delete-help-center-article-translation";
describe("useDeleteHelpCenterArticleTranslation", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteHelpCenterArticleTranslation,
    operationId: "deleteQuillsHelpCenterArticleTranslation",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      query: { locale: "en" },
    },
    response: deleteHelpCenterArticleTranslationFixture.ok(),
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
