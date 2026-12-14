import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { reorderStatusGroupsFixture } from "../../api/team/reorder-status-groups.fixture";
import { useReorderStatusGroups } from "./use-reorder-status-groups";
describe("useReorderStatusGroups", () => {
  describeHookContract({
    kind: "mutation",
    hook: useReorderStatusGroups,
    operationId: "reorderQuillsStatusGroups",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { groupIds: [] },
    },
    response: reorderStatusGroupsFixture.ok(),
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
