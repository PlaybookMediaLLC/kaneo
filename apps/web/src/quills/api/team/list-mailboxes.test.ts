import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listMailboxes } from "./list-mailboxes";
import { listMailboxesFixture } from "./list-mailboxes.fixture";
describe("listMailboxes", () => {
  describeOperationContract({
    operationId: "listQuillsMailboxes",
    operation: listMailboxes,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listMailboxesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/mailboxes",
    statuses: [401, 403, 429],
  });
});
