import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listSupportProducts } from "./list-support-products";
import { listSupportProductsFixture } from "./list-support-products.fixture";
describe("listSupportProducts", () => {
  describeOperationContract({
    operationId: "listQuillsSupportProducts",
    operation: listSupportProducts,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listSupportProductsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/settings/products",
    statuses: [401, 403, 429],
  });
});
