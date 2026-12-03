import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { triggerMailboxSync } from "./trigger-mailbox-sync";
import { triggerMailboxSyncFixture } from "./trigger-mailbox-sync.fixture";
describe("triggerMailboxSync", () => {
  describeOperationContract({
    operationId: "triggerQuillsMailboxSync",
    operation: triggerMailboxSync,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        mailboxId: "mailbox-id_test_1",
      },
    },
    response: triggerMailboxSyncFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/mailboxes/mailbox-id_test_1/sync",
    statuses: [401, 403, 404, 429],
  });
});
