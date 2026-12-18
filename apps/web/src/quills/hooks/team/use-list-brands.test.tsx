import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listBrandsFixture } from "../../api/team/list-brands.fixture";
import { useListBrands } from "./use-list-brands";
describe("useListBrands", () => {
  describeHookContract({
    kind: "query",
    hook: useListBrands,
    operationId: "listQuillsBrands",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listBrandsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
