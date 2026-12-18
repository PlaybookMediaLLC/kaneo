import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listTicketTypes } from "./list-ticket-types";
import { listTicketTypesFixture } from "./list-ticket-types.fixture";
describe("listTicketTypes", () => {
  describeOperationContract({
    operationId: "listQuillsTicketTypes",
    operation: listTicketTypes,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listTicketTypesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/ticket-types",
    statuses: [401, 403, 429],
  });
});
