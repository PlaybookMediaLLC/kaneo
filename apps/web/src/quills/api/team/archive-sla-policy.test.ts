import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { archiveSlaPolicy } from "./archive-sla-policy";
import { archiveSlaPolicyFixture } from "./archive-sla-policy.fixture";
describe("archiveSlaPolicy", () => {
  describeOperationContract({
    operationId: "archiveQuillsSlaPolicy",
    operation: archiveSlaPolicy,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        slaPolicyId: "sla-policy-id_test_1",
      },
    },
    response: archiveSlaPolicyFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/sla-policies/sla-policy-id_test_1/archive",
    statuses: [401, 403, 404, 409, 429],
  });
});
