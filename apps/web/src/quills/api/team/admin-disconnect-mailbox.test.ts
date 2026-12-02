import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { adminDisconnectMailbox } from "./admin-disconnect-mailbox";
import { adminDisconnectMailboxFixture } from "./admin-disconnect-mailbox.fixture";
describe("adminDisconnectMailbox", () => {
  describeOperationContract({
    operationId: "adminDisconnectQuillsMailbox",
    operation: adminDisconnectMailbox,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        mailboxId: "mailbox-id_test_1",
      },
    },
    response: adminDisconnectMailboxFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/mailboxes/mailbox-id_test_1/admin-disconnect",
    statuses: [401, 403, 404, 429],
  });
});
