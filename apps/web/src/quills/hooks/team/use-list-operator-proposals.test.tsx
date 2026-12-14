import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listOperatorProposalsFixture } from "../../api/team/list-operator-proposals.fixture";
import { useListOperatorProposals } from "./use-list-operator-proposals";
describe("useListOperatorProposals", () => {
  describeHookContract({
    kind: "query",
    hook: useListOperatorProposals,
    operationId: "listQuillsOperatorProposals",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listOperatorProposalsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
