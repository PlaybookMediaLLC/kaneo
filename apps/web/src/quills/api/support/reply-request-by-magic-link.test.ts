import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { replyRequestByMagicLink } from "./reply-request-by-magic-link";
import { replyRequestByMagicLinkFixture } from "./reply-request-by-magic-link.fixture";
describe("replyRequestByMagicLink", () => {
  describeOperationContract({
    credentials: "omit",
    statusProblems: { 404: "gone" },
    operationId: "replyQuillsRequestByMagicLink",
    operation: replyRequestByMagicLink,
    request: {
      param: { workspace: "workspace_test_1", token: "mail_link_value" },
      json: { content: "value" },
    },
    response: replyRequestByMagicLinkFixture.ok(),
    method: "post",
    path: "/api/quills-public/workspace_test_1/request-link/mail_link_value/reply",
    statuses: [404, 429],
  });
});
