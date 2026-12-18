import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getHelpCenterCategoryFixture } from "../../api/team/get-help-center-category.fixture";
import { useGetHelpCenterCategory } from "./use-get-help-center-category";
describe("useGetHelpCenterCategory", () => {
  describeHookContract({
    kind: "query",
    hook: useGetHelpCenterCategory,
    operationId: "getQuillsHelpCenterCategory",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        categoryId: "category-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", categoryId: "category-id_test_1" },
    },
    response: getHelpCenterCategoryFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
