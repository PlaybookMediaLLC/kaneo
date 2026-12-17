import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { bulkUpdateTickets } from "./bulk-update-tickets";
import { bulkUpdateTicketsFixture } from "./bulk-update-tickets.fixture";
describe("bulkUpdateTickets", () => {
  describeOperationContract({
    operationId: "bulkUpdateQuillsTickets",
    operation: bulkUpdateTickets,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        ticketIds: ["ticket_test_1"],
        action: { type: "assign", assignTo: "me" },
      },
    },
    response: bulkUpdateTicketsFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/tickets/bulk",
    statuses: [401, 403, 404, 409, 429],
  });
});
