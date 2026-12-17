import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { reorderTicketStatusesFixture } from "../../api/team/reorder-ticket-statuses.fixture";
import { useReorderTicketStatuses } from "./use-reorder-ticket-statuses";
describe("useReorderTicketStatuses", () => {
  describeHookContract({
    kind: "mutation",
    hook: useReorderTicketStatuses,
    operationId: "reorderQuillsTicketStatuses",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { statusIds: [] },
    },
    response: reorderTicketStatusesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listTicketStatuses",
      ),
    ],
  });
});
