import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createStatusComponentFixture } from "../../api/team/create-status-component.fixture";
import { useCreateStatusComponent } from "./use-create-status-component";
describe("useCreateStatusComponent", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateStatusComponent,
    operationId: "createQuillsStatusComponent",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value" },
    },
    response: createStatusComponentFixture.ok(),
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
