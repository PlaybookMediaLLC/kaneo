import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { reconnectMailboxFixture } from "../../api/team/reconnect-mailbox.fixture";
import { useReconnectMailbox } from "./use-reconnect-mailbox";
describe("useReconnectMailbox", () => {
  describeHookContract({
    kind: "mutation",
    hook: useReconnectMailbox,
    operationId: "reconnectQuillsMailbox",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        mailboxId: "mailbox-id_test_1",
      },
    },
    response: reconnectMailboxFixture.ok(),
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
