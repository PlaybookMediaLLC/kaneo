import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteTicketStatusFixture } from "../../api/team/delete-ticket-status.fixture";
import { useDeleteTicketStatus } from "./use-delete-ticket-status";
describe("useDeleteTicketStatus", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteTicketStatus,
    operationId: "deleteQuillsTicketStatus",
    request: {
      param: { workspaceId: "workspace_test_1", statusId: "status-id_test_1" },
    },
    response: deleteTicketStatusFixture.ok(),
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
