import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createOperatorProposal } from "./create-operator-proposal";
import { createOperatorProposalFixture } from "./create-operator-proposal.fixture";
describe("createOperatorProposal", () => {
  describeOperationContract({
    operationId: "createQuillsOperatorProposal",
    operation: createOperatorProposal,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        targetType: "kb_article",
        action: "create",
        title: "value",
        rationale: "value",
        diffAfter: {},
      },
    },
    response: createOperatorProposalFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/operator/proposals",
    statuses: [400, 401, 403, 404, 429],
  });
});
