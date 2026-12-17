import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createTicketStatus } from "./create-ticket-status";
import { createTicketStatusFixture } from "./create-ticket-status.fixture";
describe("createTicketStatus", () => {
  describeOperationContract({
    operationId: "createQuillsTicketStatus",
    operation: createTicketStatus,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", color: "value", category: "open" },
    },
    response: createTicketStatusFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/ticket-statuses",
    statuses: [401, 403, 404, 409, 429],
  });
});
