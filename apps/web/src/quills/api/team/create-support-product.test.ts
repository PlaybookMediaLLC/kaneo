import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createSupportProduct } from "./create-support-product";
import { createSupportProductFixture } from "./create-support-product.fixture";
describe("createSupportProduct", () => {
  describeOperationContract({
    operationId: "createQuillsSupportProduct",
    operation: createSupportProduct,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        name: "value",
        color: "value",
        teamId: null,
        brandId: null,
        helpCategoryId: null,
        slug: "value",
      },
    },
    response: createSupportProductFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/settings/products",
    statuses: [401, 403, 404, 409, 429],
  });
});
