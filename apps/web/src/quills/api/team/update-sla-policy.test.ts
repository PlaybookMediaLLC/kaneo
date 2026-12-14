import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateSlaPolicy } from "./update-sla-policy";
import { updateSlaPolicyFixture } from "./update-sla-policy.fixture";
describe("updateSlaPolicy", () => {
  describeOperationContract({
    operationId: "updateQuillsSlaPolicy",
    operation: updateSlaPolicy,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        slaPolicyId: "sla-policy-id_test_1",
      },
      json: {},
    },
    response: updateSlaPolicyFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/sla-policies/sla-policy-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
