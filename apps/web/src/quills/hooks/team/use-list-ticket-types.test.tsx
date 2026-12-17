import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listTicketTypesFixture } from "../../api/team/list-ticket-types.fixture";
import { useListTicketTypes } from "./use-list-ticket-types";
describe("useListTicketTypes", () => {
  describeHookContract({
    kind: "query",
    hook: useListTicketTypes,
    operationId: "listQuillsTicketTypes",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listTicketTypesFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
