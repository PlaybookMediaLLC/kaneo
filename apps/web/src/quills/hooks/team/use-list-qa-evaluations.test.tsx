import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listQaEvaluationsFixture } from "../../api/team/list-qa-evaluations.fixture";
import { useListQaEvaluations } from "./use-list-qa-evaluations";
describe("useListQaEvaluations", () => {
  describeHookContract({
    kind: "query",
    hook: useListQaEvaluations,
    operationId: "listQuillsQaEvaluations",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listQaEvaluationsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
