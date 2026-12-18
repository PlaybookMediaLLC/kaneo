import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { postStatusIncidentUpdateFixture } from "../../api/team/post-status-incident-update.fixture";
import { usePostStatusIncidentUpdate } from "./use-post-status-incident-update";
describe("usePostStatusIncidentUpdate", () => {
  describeHookContract({
    kind: "mutation",
    hook: usePostStatusIncidentUpdate,
    operationId: "postQuillsStatusIncidentUpdate",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        incidentId: "incident-id_test_1",
      },
      json: { status: "investigating", body: "value" },
    },
    response: postStatusIncidentUpdateFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listStatusIncidents",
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
        "listStatusComponents",
      ),
    ],
  });
});
