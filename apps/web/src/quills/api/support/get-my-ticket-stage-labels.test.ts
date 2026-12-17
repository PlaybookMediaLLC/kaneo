import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getMyTicketStageLabels } from "./get-my-ticket-stage-labels";
import { getMyTicketStageLabelsFixture } from "./get-my-ticket-stage-labels.fixture";
describe("getMyTicketStageLabels", () => {
  describeOperationContract({
    operationId: "getQuillsMyTicketStageLabels",
    operation: getMyTicketStageLabels,
    request: { param: { workspace: "workspace_test_1" } },
    response: getMyTicketStageLabelsFixture.ok(),
    method: "get",
    path: "/api/quills-public/workspace_test_1/support/ticket-stage-labels",
    statuses: [401, 403, 404],
  });
});
