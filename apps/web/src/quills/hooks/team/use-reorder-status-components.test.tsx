import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { reorderStatusComponentsFixture } from "../../api/team/reorder-status-components.fixture";
import { useReorderStatusComponents } from "./use-reorder-status-components";
describe("useReorderStatusComponents", () => {
  describeHookContract({
    kind: "mutation",
    hook: useReorderStatusComponents,
    operationId: "reorderQuillsStatusComponents",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { componentIds: [] },
    },
    response: reorderStatusComponentsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listStatusComponents",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getStatusSummary",
      ),
    ],
  });
});
