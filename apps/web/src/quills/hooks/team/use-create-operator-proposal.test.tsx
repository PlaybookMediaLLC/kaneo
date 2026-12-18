import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createOperatorProposalFixture } from "../../api/team/create-operator-proposal.fixture";
import { useCreateOperatorProposal } from "./use-create-operator-proposal";
describe("useCreateOperatorProposal", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateOperatorProposal,
    operationId: "createQuillsOperatorProposal",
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
