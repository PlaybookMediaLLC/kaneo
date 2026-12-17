import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createTicketStatusFixture } from "../../api/team/create-ticket-status.fixture";
import { useCreateTicketStatus } from "./use-create-ticket-status";
describe("useCreateTicketStatus", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateTicketStatus,
    operationId: "createQuillsTicketStatus",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", color: "value", category: "open" },
    },
    response: createTicketStatusFixture.ok(),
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
