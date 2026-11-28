import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { replyRequestByMagicLinkFixture } from "../../api/support/reply-request-by-magic-link.fixture";
import { useReplyRequestByMagicLink } from "./use-reply-request-by-magic-link";
describe("useReplyRequestByMagicLink", () => {
  describeHookContract({
    kind: "mutation",
    hook: useReplyRequestByMagicLink,
    operationId: "replyQuillsRequestByMagicLink",
    request: {
      param: { workspace: "workspace_test_1", token: "mail_link_value" },
      json: { content: "value" },
    },
    response: replyRequestByMagicLinkFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "support",
        "getRequestByMagicLink",
      ),
    ],
  });
});
