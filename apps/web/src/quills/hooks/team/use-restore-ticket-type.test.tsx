import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { restoreTicketTypeFixture } from "../../api/team/restore-ticket-type.fixture";
import { useRestoreTicketType } from "./use-restore-ticket-type";
describe("useRestoreTicketType", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRestoreTicketType,
    operationId: "restoreQuillsTicketType",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        ticketTypeId: "ticket-type-id_test_1",
      },
    },
    response: restoreTicketTypeFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listTicketTypes",
      ),
    ],
  });
});
