import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateMailboxFixture } from "../../api/team/update-mailbox.fixture";
import { useUpdateMailbox } from "./use-update-mailbox";
describe("useUpdateMailbox", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateMailbox,
    operationId: "updateQuillsMailbox",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        mailboxId: "mailbox-id_test_1",
      },
      json: {},
    },
    response: updateMailboxFixture.ok(),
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
