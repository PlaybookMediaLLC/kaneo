import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createTicketType } from "./create-ticket-type";
import { createTicketTypeFixture } from "./create-ticket-type.fixture";
describe("createTicketType", () => {
  describeOperationContract({
    operationId: "createQuillsTicketType",
    operation: createTicketType,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", category: "customer" },
    },
    response: createTicketTypeFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/ticket-types",
    statuses: [401, 403, 404, 409, 429],
  });
});
