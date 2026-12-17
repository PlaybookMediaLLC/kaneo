import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { archiveTicketTypeFixture } from "../../api/team/archive-ticket-type.fixture";
import { useArchiveTicketType } from "./use-archive-ticket-type";
describe("useArchiveTicketType", () => {
  describeHookContract({
    kind: "mutation",
    hook: useArchiveTicketType,
    operationId: "archiveQuillsTicketType",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        ticketTypeId: "ticket-type-id_test_1",
      },
    },
    response: archiveTicketTypeFixture.ok(),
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
