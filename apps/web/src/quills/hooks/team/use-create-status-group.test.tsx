import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createStatusGroupFixture } from "../../api/team/create-status-group.fixture";
import { useCreateStatusGroup } from "./use-create-status-group";
describe("useCreateStatusGroup", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateStatusGroup,
    operationId: "createQuillsStatusGroup",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value" },
    },
    response: createStatusGroupFixture.ok(),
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
