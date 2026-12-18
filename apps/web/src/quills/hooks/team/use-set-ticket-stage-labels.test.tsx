import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { setTicketStageLabelsFixture } from "../../api/team/set-ticket-stage-labels.fixture";
import { useSetTicketStageLabels } from "./use-set-ticket-stage-labels";
describe("useSetTicketStageLabels", () => {
  describeHookContract({
    kind: "mutation",
    hook: useSetTicketStageLabels,
    operationId: "setQuillsTicketStageLabels",
    request: { param: { workspaceId: "workspace_test_1" }, json: {} },
    response: setTicketStageLabelsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getTicketStageLabels",
      ),
    ],
  });
});
