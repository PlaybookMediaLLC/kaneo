import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateStatusGroupFixture } from "../../api/team/update-status-group.fixture";
import { useUpdateStatusGroup } from "./use-update-status-group";
describe("useUpdateStatusGroup", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateStatusGroup,
    operationId: "updateQuillsStatusGroup",
    request: {
      param: { workspaceId: "workspace_test_1", groupId: "group-id_test_1" },
      json: {},
    },
    response: updateStatusGroupFixture.ok(),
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
