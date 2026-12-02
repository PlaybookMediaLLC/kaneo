import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { disconnectMailboxFixture } from "../../api/team/disconnect-mailbox.fixture";
import { useDisconnectMailbox } from "./use-disconnect-mailbox";
describe("useDisconnectMailbox", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDisconnectMailbox,
    operationId: "disconnectQuillsMailbox",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        mailboxId: "mailbox-id_test_1",
      },
    },
    response: disconnectMailboxFixture.ok(),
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
