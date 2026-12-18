import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createTicketTypeFixture } from "../../api/team/create-ticket-type.fixture";
import { useCreateTicketType } from "./use-create-ticket-type";
describe("useCreateTicketType", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateTicketType,
    operationId: "createQuillsTicketType",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", category: "customer" },
    },
    response: createTicketTypeFixture.ok(),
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
