import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { reconnectMailbox } from "./reconnect-mailbox";
import { reconnectMailboxFixture } from "./reconnect-mailbox.fixture";
describe("reconnectMailbox", () => {
  describeOperationContract({
    operationId: "reconnectQuillsMailbox",
    operation: reconnectMailbox,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        mailboxId: "mailbox-id_test_1",
      },
    },
    response: reconnectMailboxFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/mailboxes/mailbox-id_test_1/reconnect",
    statuses: [400, 401, 403, 404, 429],
  });
});
