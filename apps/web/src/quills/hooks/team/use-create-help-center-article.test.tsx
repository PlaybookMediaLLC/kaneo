import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createHelpCenterArticleFixture } from "../../api/team/create-help-center-article.fixture";
import { useCreateHelpCenterArticle } from "./use-create-help-center-article";
describe("useCreateHelpCenterArticle", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateHelpCenterArticle,
    operationId: "createQuillsHelpCenterArticle",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { title: "value", content: "value" },
    },
    response: createHelpCenterArticleFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterArticles",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterCategories",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getSetupState",
      ),
    ],
  });
});
