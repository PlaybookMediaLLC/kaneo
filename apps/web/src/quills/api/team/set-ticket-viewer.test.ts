import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { setTicketViewer } from "./set-ticket-viewer";
describe("setTicketViewer", () => {
  describeOperationContract({
    operationId: "setQuillsTicketViewer",
    operation: setTicketViewer,
    request: {
      param: { workspaceId: "workspace_test_1", ticketId: "ticket-id_test_1" },
      json: { state: "viewing" },
    },
    response: { ok: true },
    method: "put",
    path: "/api/quills/workspace_test_1/tickets/ticket-id_test_1/presence",
    statuses: [401, 403, 404, 429],
  });
});
