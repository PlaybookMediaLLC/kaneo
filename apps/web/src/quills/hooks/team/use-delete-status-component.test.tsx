import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteStatusComponentFixture } from "../../api/team/delete-status-component.fixture";
import { useDeleteStatusComponent } from "./use-delete-status-component";
describe("useDeleteStatusComponent", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteStatusComponent,
    operationId: "deleteQuillsStatusComponent",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        componentId: "component-id_test_1",
      },
    },
    response: deleteStatusComponentFixture.ok(),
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
