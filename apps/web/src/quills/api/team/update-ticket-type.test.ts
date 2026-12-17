import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateTicketType } from "./update-ticket-type";
import { updateTicketTypeFixture } from "./update-ticket-type.fixture";
describe("updateTicketType", () => {
  describeOperationContract({
    operationId: "updateQuillsTicketType",
    operation: updateTicketType,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        ticketTypeId: "ticket-type-id_test_1",
      },
      json: {},
    },
    response: updateTicketTypeFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/ticket-types/ticket-type-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
