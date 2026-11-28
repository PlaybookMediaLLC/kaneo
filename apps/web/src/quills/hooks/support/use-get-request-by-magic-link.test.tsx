import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getRequestByMagicLinkFixture } from "../../api/support/get-request-by-magic-link.fixture";
import { useGetRequestByMagicLink } from "./use-get-request-by-magic-link";
describe("useGetRequestByMagicLink", () => {
  describeHookContract({
    kind: "query",
    hook: useGetRequestByMagicLink,
    operationId: "getQuillsRequestByMagicLink",
    request: {
      param: { workspace: "workspace_test_1", token: "mail_link_value" },
    },
    emptyRequest: { param: { workspace: "", token: "mail_link_value" } },
    response: getRequestByMagicLinkFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
