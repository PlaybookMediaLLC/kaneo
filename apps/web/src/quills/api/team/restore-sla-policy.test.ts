import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { restoreSlaPolicy } from "./restore-sla-policy";
import { restoreSlaPolicyFixture } from "./restore-sla-policy.fixture";
describe("restoreSlaPolicy", () => {
  describeOperationContract({
    operationId: "restoreQuillsSlaPolicy",
    operation: restoreSlaPolicy,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        slaPolicyId: "sla-policy-id_test_1",
      },
    },
    response: restoreSlaPolicyFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/sla-policies/sla-policy-id_test_1/restore",
    statuses: [401, 403, 404, 409, 429],
  });
});
