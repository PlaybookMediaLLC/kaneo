import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateTicketTypeFixture } from "../../api/team/update-ticket-type.fixture";
import { useUpdateTicketType } from "./use-update-ticket-type";
describe("useUpdateTicketType", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateTicketType,
    operationId: "updateQuillsTicketType",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        ticketTypeId: "ticket-type-id_test_1",
      },
      json: {},
    },
    response: updateTicketTypeFixture.ok(),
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
