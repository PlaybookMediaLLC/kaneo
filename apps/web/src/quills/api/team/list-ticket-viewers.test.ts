import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listTicketViewers } from "./list-ticket-viewers";
describe("listTicketViewers", () => {
  describeOperationContract({
    operationId: "listQuillsTicketViewers",
    operation: listTicketViewers,
    request: {
      param: { workspaceId: "workspace_test_1", ticketId: "ticket-id_test_1" },
    },
    response: { viewers: [] },
    method: "get",
    path: "/api/quills/workspace_test_1/tickets/ticket-id_test_1/presence",
    statuses: [401, 403, 404, 429],
  });
});
