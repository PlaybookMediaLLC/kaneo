import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { archiveTicketType } from "./archive-ticket-type";
import { archiveTicketTypeFixture } from "./archive-ticket-type.fixture";
describe("archiveTicketType", () => {
  describeOperationContract({
    operationId: "archiveQuillsTicketType",
    operation: archiveTicketType,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        ticketTypeId: "ticket-type-id_test_1",
      },
    },
    response: archiveTicketTypeFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/ticket-types/ticket-type-id_test_1/archive",
    statuses: [401, 403, 404, 409, 429],
  });
});
