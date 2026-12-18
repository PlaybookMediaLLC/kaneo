import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getMyTicketStageLabelsFixture } from "../../api/support/get-my-ticket-stage-labels.fixture";
import { useGetMyTicketStageLabels } from "./use-get-my-ticket-stage-labels";
describe("useGetMyTicketStageLabels", () => {
  describeHookContract({
    kind: "query",
    hook: useGetMyTicketStageLabels,
    operationId: "getQuillsMyTicketStageLabels",
    request: { param: { workspace: "workspace_test_1" } },
    emptyRequest: { param: { workspace: "" } },
    response: getMyTicketStageLabelsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
