import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getRequestByMagicLink } from "./get-request-by-magic-link";
import { getRequestByMagicLinkFixture } from "./get-request-by-magic-link.fixture";
describe("getRequestByMagicLink", () => {
  describeOperationContract({
    credentials: "omit",
    statusProblems: { 404: "gone" },
    operationId: "getQuillsRequestByMagicLink",
    operation: getRequestByMagicLink,
    request: {
      param: { workspace: "workspace_test_1", token: "mail_link_value" },
    },
    response: getRequestByMagicLinkFixture.ok(),
    method: "get",
    path: "/api/quills-public/workspace_test_1/request-link/mail_link_value",
    statuses: [404, 429],
  });
});
