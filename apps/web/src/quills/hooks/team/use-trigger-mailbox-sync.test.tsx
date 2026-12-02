import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { triggerMailboxSyncFixture } from "../../api/team/trigger-mailbox-sync.fixture";
import { useTriggerMailboxSync } from "./use-trigger-mailbox-sync";
describe("useTriggerMailboxSync", () => {
  describeHookContract({
    kind: "mutation",
    hook: useTriggerMailboxSync,
    operationId: "triggerQuillsMailboxSync",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        mailboxId: "mailbox-id_test_1",
      },
    },
    response: triggerMailboxSyncFixture.ok(),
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
