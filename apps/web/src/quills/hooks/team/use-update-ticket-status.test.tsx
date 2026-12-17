import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateTicketStatusFixture } from "../../api/team/update-ticket-status.fixture";
import { useUpdateTicketStatus } from "./use-update-ticket-status";
describe("useUpdateTicketStatus", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateTicketStatus,
    operationId: "updateQuillsTicketStatus",
    request: {
      param: { workspaceId: "workspace_test_1", statusId: "status-id_test_1" },
      json: {},
    },
    response: updateTicketStatusFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listTicketStatuses",
      ),
    ],
  });
});
