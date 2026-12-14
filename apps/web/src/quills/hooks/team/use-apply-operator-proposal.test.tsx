import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { applyOperatorProposalFixture } from "../../api/team/apply-operator-proposal.fixture";
import { useApplyOperatorProposal } from "./use-apply-operator-proposal";
describe("useApplyOperatorProposal", () => {
  describeHookContract({
    kind: "mutation",
    hook: useApplyOperatorProposal,
    operationId: "applyQuillsOperatorProposal",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        proposalId: "proposal-id_test_1",
      },
      json: {},
    },
    response: applyOperatorProposalFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listOperatorProposals",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getOperatorOverview",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getOperatorThread",
      ),
    ],
  });
});
