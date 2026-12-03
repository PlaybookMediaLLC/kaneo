import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { startMailboxOAuth } from "./start-mailbox-oauth";
import { startMailboxOAuthFixture } from "./start-mailbox-oauth.fixture";
describe("startMailboxOAuth", () => {
  describeOperationContract({
    operationId: "startQuillsMailboxOAuth",
    operation: startMailboxOAuth,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { provider: "gmail", accountKind: "shared" },
    },
    response: startMailboxOAuthFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/mailboxes/oauth/start",
    statuses: [401, 403, 409, 429],
  });
});
