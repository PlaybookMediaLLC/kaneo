import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getPortalProduct } from "./get-portal-product";
import { getPortalProductFixture } from "./get-portal-product.fixture";
describe("getPortalProduct", () => {
  describeOperationContract({
    operationId: "getQuillsPortalProduct",
    operation: getPortalProduct,
    request: { param: { workspace: "workspace_test_1", product: "value" } },
    response: getPortalProductFixture.ok(),
    method: "get",
    path: "/api/quills-public/workspace_test_1/portal/products/value",
    statuses: [403, 404],
  });
});
