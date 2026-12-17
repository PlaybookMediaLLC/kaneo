import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { restoreTicketType } from "./restore-ticket-type";
import { restoreTicketTypeFixture } from "./restore-ticket-type.fixture";
describe("restoreTicketType", () => {
  describeOperationContract({
    operationId: "restoreQuillsTicketType",
    operation: restoreTicketType,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        ticketTypeId: "ticket-type-id_test_1",
      },
    },
    response: restoreTicketTypeFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/ticket-types/ticket-type-id_test_1/restore",
    statuses: [401, 403, 404, 409, 429],
  });
});
