import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listBrands } from "./list-brands";
import { listBrandsFixture } from "./list-brands.fixture";
describe("listBrands", () => {
  describeOperationContract({
    operationId: "listQuillsBrands",
    operation: listBrands,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listBrandsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/settings/brands",
    statuses: [401, 403, 429],
  });
});
