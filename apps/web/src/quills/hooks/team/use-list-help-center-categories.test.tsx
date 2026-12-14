import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listHelpCenterCategoriesFixture } from "../../api/team/list-help-center-categories.fixture";
import { useListHelpCenterCategories } from "./use-list-help-center-categories";
describe("useListHelpCenterCategories", () => {
  describeHookContract({
    kind: "query",
    hook: useListHelpCenterCategories,
    operationId: "listQuillsHelpCenterCategories",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listHelpCenterCategoriesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
