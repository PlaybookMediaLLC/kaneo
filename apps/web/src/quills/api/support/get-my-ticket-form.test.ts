import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getMyTicketForm } from "./get-my-ticket-form";
import { getMyTicketFormFixture } from "./get-my-ticket-form.fixture";
describe("getMyTicketForm", () => {
  describeOperationContract({
    operationId: "getQuillsMyTicketForm",
    operation: getMyTicketForm,
    request: { param: { workspace: "workspace_test_1" } },
    response: getMyTicketFormFixture.ok(),
    method: "get",
    path: "/api/quills-public/workspace_test_1/support/ticket-form",
    statuses: [401, 403, 404],
  });
});
