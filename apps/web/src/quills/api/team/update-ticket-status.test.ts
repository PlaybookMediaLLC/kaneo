import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateTicketStatus } from "./update-ticket-status";
import { updateTicketStatusFixture } from "./update-ticket-status.fixture";
describe("updateTicketStatus", () => {
  describeOperationContract({
    operationId: "updateQuillsTicketStatus",
    operation: updateTicketStatus,
    request: {
      param: { workspaceId: "workspace_test_1", statusId: "status-id_test_1" },
      json: {},
    },
    response: updateTicketStatusFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/ticket-statuses/status-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
