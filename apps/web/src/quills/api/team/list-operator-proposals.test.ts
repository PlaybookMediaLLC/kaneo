import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listOperatorProposals } from "./list-operator-proposals";
import { listOperatorProposalsFixture } from "./list-operator-proposals.fixture";
describe("listOperatorProposals", () => {
  describeOperationContract({
    operationId: "listQuillsOperatorProposals",
    operation: listOperatorProposals,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listOperatorProposalsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/operator/proposals",
    statuses: [401, 403, 429],
  });
});
