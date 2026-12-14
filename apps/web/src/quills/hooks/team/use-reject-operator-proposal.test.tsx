import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { rejectOperatorProposalFixture } from "../../api/team/reject-operator-proposal.fixture";
import { useRejectOperatorProposal } from "./use-reject-operator-proposal";
describe("useRejectOperatorProposal", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRejectOperatorProposal,
    operationId: "rejectQuillsOperatorProposal",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        proposalId: "proposal-id_test_1",
      },
      json: {},
    },
    response: rejectOperatorProposalFixture.ok(),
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
