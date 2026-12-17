import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getTicketStageLabels } from "./get-ticket-stage-labels";
import { getTicketStageLabelsFixture } from "./get-ticket-stage-labels.fixture";
describe("getTicketStageLabels", () => {
  describeOperationContract({
    operationId: "getQuillsTicketStageLabels",
    operation: getTicketStageLabels,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: getTicketStageLabelsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/ticket-stage-labels",
    statuses: [401, 403, 429],
  });
});
