import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateSupportProductFixture } from "../../api/team/update-support-product.fixture";
import { useUpdateSupportProduct } from "./use-update-support-product";
describe("useUpdateSupportProduct", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateSupportProduct,
    operationId: "updateQuillsSupportProduct",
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
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listConversationViews",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listTickets",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listSupportProducts",
      ),
    ],
  });
});
