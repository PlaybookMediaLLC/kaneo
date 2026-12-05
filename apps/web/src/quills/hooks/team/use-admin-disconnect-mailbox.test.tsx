import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { adminDisconnectMailboxFixture } from "../../api/team/admin-disconnect-mailbox.fixture";
import { useAdminDisconnectMailbox } from "./use-admin-disconnect-mailbox";
describe("useAdminDisconnectMailbox", () => {
  describeHookContract({
    kind: "mutation",
    hook: useAdminDisconnectMailbox,
    operationId: "adminDisconnectQuillsMailbox",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        mailboxId: "mailbox-id_test_1",
      },
    },
    response: adminDisconnectMailboxFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listOffboardingMailboxes",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listMailboxes",
      ),
    ],
  });
});
