import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { rejectOperatorProposal } from "./reject-operator-proposal";
import { rejectOperatorProposalFixture } from "./reject-operator-proposal.fixture";
describe("rejectOperatorProposal", () => {
  describeOperationContract({
    operationId: "rejectQuillsOperatorProposal",
    operation: rejectOperatorProposal,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        proposalId: "proposal-id_test_1",
      },
      json: {},
    },
    response: rejectOperatorProposalFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/operator/proposals/proposal-id_test_1/reject",
    statuses: [401, 403, 404, 409, 429],
  });
});
