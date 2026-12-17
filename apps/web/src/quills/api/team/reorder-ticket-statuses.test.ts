import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { reorderTicketStatuses } from "./reorder-ticket-statuses";
import { reorderTicketStatusesFixture } from "./reorder-ticket-statuses.fixture";
describe("reorderTicketStatuses", () => {
  describeOperationContract({
    operationId: "reorderQuillsTicketStatuses",
    operation: reorderTicketStatuses,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { statusIds: [] },
    },
    response: reorderTicketStatusesFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/ticket-statuses/order",
    statuses: [401, 403, 404, 409, 429],
  });
});
