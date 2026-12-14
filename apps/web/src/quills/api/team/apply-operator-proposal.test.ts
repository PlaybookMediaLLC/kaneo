import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { applyOperatorProposal } from "./apply-operator-proposal";
import { applyOperatorProposalFixture } from "./apply-operator-proposal.fixture";
describe("applyOperatorProposal", () => {
  describeOperationContract({
    operationId: "applyQuillsOperatorProposal",
    operation: applyOperatorProposal,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        proposalId: "proposal-id_test_1",
      },
      json: {},
    },
    response: applyOperatorProposalFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/operator/proposals/proposal-id_test_1/apply",
    statuses: [400, 401, 403, 404, 409, 429],
  });
});
