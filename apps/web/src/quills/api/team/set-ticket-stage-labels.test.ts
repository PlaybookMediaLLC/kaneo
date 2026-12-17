import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { setTicketStageLabels } from "./set-ticket-stage-labels";
import { setTicketStageLabelsFixture } from "./set-ticket-stage-labels.fixture";
describe("setTicketStageLabels", () => {
  describeOperationContract({
    operationId: "setQuillsTicketStageLabels",
    operation: setTicketStageLabels,
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: setTicketStageLabelsFixture.ok(),
    method: "put",
    path: "/api/quills/workspace_test_1/ticket-stage-labels",
    statuses: [401, 403, 429],
  });
});
