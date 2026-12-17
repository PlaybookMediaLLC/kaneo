import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteTicketStatus } from "./delete-ticket-status";
import { deleteTicketStatusFixture } from "./delete-ticket-status.fixture";
describe("deleteTicketStatus", () => {
  describeOperationContract({
    operationId: "deleteQuillsTicketStatus",
    operation: deleteTicketStatus,
    request: {
      param: { workspaceId: "workspace_test_1", statusId: "status-id_test_1" },
    },
    response: deleteTicketStatusFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/ticket-statuses/status-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
