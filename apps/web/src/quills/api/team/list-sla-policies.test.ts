import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listSlaPolicies } from "./list-sla-policies";
import { listSlaPoliciesFixture } from "./list-sla-policies.fixture";
describe("listSlaPolicies", () => {
  describeOperationContract({
    operationId: "listQuillsSlaPolicies",
    operation: listSlaPolicies,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listSlaPoliciesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/sla-policies",
    statuses: [401, 403, 429],
  });
});
