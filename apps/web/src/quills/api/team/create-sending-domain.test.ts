import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createSendingDomain } from "./create-sending-domain";
import { createSendingDomainFixture } from "./create-sending-domain.fixture";
describe("createSendingDomain", () => {
  describeOperationContract({
    operationId: "createQuillsSendingDomain",
    operation: createSendingDomain,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { domain: "value" },
    },
    response: createSendingDomainFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/support/email-channel/domains",
    statuses: [400, 401, 403, 404, 409, 429],
  });
});
