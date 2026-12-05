import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { connectImapMailboxFixture } from "../../api/team/connect-imap-mailbox.fixture";
import { useConnectImapMailbox } from "./use-connect-imap-mailbox";
describe("useConnectImapMailbox", () => {
  describeHookContract({
    kind: "mutation",
    hook: useConnectImapMailbox,
    operationId: "connectQuillsImapMailbox",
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
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listMailboxes",
      ),
    ],
  });
});
