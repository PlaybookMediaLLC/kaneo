import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createHelpCenterCategory } from "./create-help-center-category";
import { createHelpCenterCategoryFixture } from "./create-help-center-category.fixture";
describe("createHelpCenterCategory", () => {
  describeOperationContract({
    operationId: "createQuillsHelpCenterCategory",
    operation: createHelpCenterCategory,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value" },
    },
    response: createHelpCenterCategoryFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/help-center/categories",
    statuses: [401, 403, 404, 409, 429],
  });
});
