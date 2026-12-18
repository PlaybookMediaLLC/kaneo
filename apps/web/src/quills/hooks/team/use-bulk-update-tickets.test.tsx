import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { bulkUpdateTicketsFixture } from "../../api/team/bulk-update-tickets.fixture";
import { useBulkUpdateTickets } from "./use-bulk-update-tickets";
describe("useBulkUpdateTickets", () => {
  describeHookContract({
    kind: "mutation",
    hook: useBulkUpdateTickets,
    operationId: "bulkUpdateQuillsTickets",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        ticketIds: ["ticket_test_1"],
        action: { type: "assign", assignTo: "me" },
      },
    },
    response: bulkUpdateTicketsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getTicket",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listTickets",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getTeamCounts",
      ),
    ],
  });
});
