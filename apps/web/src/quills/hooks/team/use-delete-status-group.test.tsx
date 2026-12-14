import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteStatusGroupFixture } from "../../api/team/delete-status-group.fixture";
import { useDeleteStatusGroup } from "./use-delete-status-group";
describe("useDeleteStatusGroup", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteStatusGroup,
    operationId: "deleteQuillsStatusGroup",
    request: {
      param: { workspaceId: "workspace_test_1", groupId: "group-id_test_1" },
    },
    response: deleteStatusGroupFixture.ok(),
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
