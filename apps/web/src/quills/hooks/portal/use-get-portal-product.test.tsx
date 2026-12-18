import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getPortalProductFixture } from "../../api/portal/get-portal-product.fixture";
import { useGetPortalProduct } from "./use-get-portal-product";
describe("useGetPortalProduct", () => {
  describeHookContract({
    kind: "query",
    hook: useGetPortalProduct,
    operationId: "getQuillsPortalProduct",
    request: { param: { workspace: "workspace_test_1", product: "value" } },
    emptyRequest: { param: { workspace: "", product: "value" } },
    response: getPortalProductFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
