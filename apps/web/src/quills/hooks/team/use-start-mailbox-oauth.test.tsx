import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { startMailboxOAuthFixture } from "../../api/team/start-mailbox-oauth.fixture";
import { useStartMailboxOauth } from "./use-start-mailbox-oauth";
describe("useStartMailboxOauth", () => {
  describeHookContract({
    kind: "mutation",
    hook: useStartMailboxOauth,
    operationId: "startQuillsMailboxOAuth",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { provider: "gmail", accountKind: "shared" },
    },
    response: startMailboxOAuthFixture.ok(),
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
