import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateMailbox } from "./update-mailbox";
import { updateMailboxFixture } from "./update-mailbox.fixture";
describe("updateMailbox", () => {
  describeOperationContract({
    operationId: "updateQuillsMailbox",
    operation: updateMailbox,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        mailboxId: "mailbox-id_test_1",
      },
      json: {},
    },
    response: updateMailboxFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/mailboxes/mailbox-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
