import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listQaScorecardsFixture } from "../../api/team/list-qa-scorecards.fixture";
import { useListQaScorecards } from "./use-list-qa-scorecards";
describe("useListQaScorecards", () => {
  describeHookContract({
    kind: "query",
    hook: useListQaScorecards,
    operationId: "listQuillsQaScorecards",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listQaScorecardsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
