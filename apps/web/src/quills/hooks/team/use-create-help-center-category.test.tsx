import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createHelpCenterCategoryFixture } from "../../api/team/create-help-center-category.fixture";
import { useCreateHelpCenterCategory } from "./use-create-help-center-category";
describe("useCreateHelpCenterCategory", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateHelpCenterCategory,
    operationId: "createQuillsHelpCenterCategory",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value" },
    },
    response: createHelpCenterCategoryFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listHelpCenterCategories",
      ),
    ],
  });
});
