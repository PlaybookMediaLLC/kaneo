import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { requestArticleTranslationFixture } from "../../api/team/request-article-translation.fixture";
import { useRequestArticleTranslation } from "./use-request-article-translation";
describe("useRequestArticleTranslation", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRequestArticleTranslation,
    operationId: "requestQuillsArticleTranslation",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
      json: { locale: "en" },
    },
    response: requestArticleTranslationFixture.ok(),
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
