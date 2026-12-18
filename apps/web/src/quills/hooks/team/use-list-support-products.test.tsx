import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listSupportProductsFixture } from "../../api/team/list-support-products.fixture";
import { useListSupportProducts } from "./use-list-support-products";
describe("useListSupportProducts", () => {
  describeHookContract({
    kind: "query",
    hook: useListSupportProducts,
    operationId: "listQuillsSupportProducts",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listSupportProductsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
