import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateStatusComponentFixture } from "../../api/team/update-status-component.fixture";
import { useUpdateStatusComponent } from "./use-update-status-component";
describe("useUpdateStatusComponent", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateStatusComponent,
    operationId: "updateQuillsStatusComponent",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        componentId: "component-id_test_1",
      },
      json: {},
    },
    response: updateStatusComponentFixture.ok(),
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
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getStatusUptime",
      ),
    ],
  });
});
