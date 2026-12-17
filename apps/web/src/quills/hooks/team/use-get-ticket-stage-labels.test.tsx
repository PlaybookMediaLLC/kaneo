import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getTicketStageLabelsFixture } from "../../api/team/get-ticket-stage-labels.fixture";
import { useGetTicketStageLabels } from "./use-get-ticket-stage-labels";
describe("useGetTicketStageLabels", () => {
  describeHookContract({
    kind: "query",
    hook: useGetTicketStageLabels,
    operationId: "getQuillsTicketStageLabels",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: getTicketStageLabelsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
