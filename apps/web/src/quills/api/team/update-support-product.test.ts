import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateSupportProduct } from "./update-support-product";
import { updateSupportProductFixture } from "./update-support-product.fixture";
describe("updateSupportProduct", () => {
  describeOperationContract({
    operationId: "updateQuillsSupportProduct",
    operation: updateSupportProduct,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        productId: "product-id_test_1",
      },
      json: {
        name: "value",
        color: "value",
        teamId: null,
        brandId: null,
        helpCategoryId: null,
        active: false,
      },
    },
    response: updateSupportProductFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/settings/products/product-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
