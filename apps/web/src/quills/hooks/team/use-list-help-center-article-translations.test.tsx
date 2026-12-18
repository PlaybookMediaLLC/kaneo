import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listHelpCenterArticleTranslationsFixture } from "../../api/team/list-help-center-article-translations.fixture";
import { useListHelpCenterArticleTranslations } from "./use-list-help-center-article-translations";
describe("useListHelpCenterArticleTranslations", () => {
  describeHookContract({
    kind: "query",
    hook: useListHelpCenterArticleTranslations,
    operationId: "listQuillsHelpCenterArticleTranslations",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        articleId: "article-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", articleId: "article-id_test_1" },
    },
    response: listHelpCenterArticleTranslationsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
