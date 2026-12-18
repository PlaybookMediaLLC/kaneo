import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createSlaPolicy } from "./create-sla-policy";
import { createSlaPolicyFixture } from "./create-sla-policy.fixture";
describe("createSlaPolicy", () => {
  describeOperationContract({
    operationId: "createQuillsSlaPolicy",
    operation: createSlaPolicy,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value" },
    },
    response: createSlaPolicyFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/sla-policies",
    statuses: [401, 403, 404, 409, 429],
  });
});
