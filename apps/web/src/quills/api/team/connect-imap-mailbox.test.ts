import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { connectImapMailbox } from "./connect-imap-mailbox";
import { connectImapMailboxFixture } from "./connect-imap-mailbox.fixture";
describe("connectImapMailbox", () => {
  describeOperationContract({
    operationId: "connectQuillsImapMailbox",
    operation: connectImapMailbox,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        accountKind: "shared",
        emailAddress: "person@example.test",
        displayName: "value",
        imapHost: "value",
        username: "value",
        password: "value",
      },
    },
    response: connectImapMailboxFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/mailboxes/imap",
    statuses: [400, 401, 403, 409, 429],
  });
});
