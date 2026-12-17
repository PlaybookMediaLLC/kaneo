import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getMyTicketFormFixture } from "../../api/support/get-my-ticket-form.fixture";
import { useGetMyTicketForm } from "./use-get-my-ticket-form";
describe("useGetMyTicketForm", () => {
  describeHookContract({
    kind: "query",
    hook: useGetMyTicketForm,
    operationId: "getQuillsMyTicketForm",
    request: { param: { workspace: "workspace_test_1" } },
    emptyRequest: { param: { workspace: "" } },
    response: getMyTicketFormFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
