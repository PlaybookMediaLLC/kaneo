import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteQaScorecardFixture } from "../../api/team/delete-qa-scorecard.fixture";
import { useDeleteQaScorecard } from "./use-delete-qa-scorecard";
describe("useDeleteQaScorecard", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteQaScorecard,
    operationId: "deleteQuillsQaScorecard",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        scorecardId: "scorecard-id_test_1",
      },
    },
    response: deleteQaScorecardFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listQaScorecards",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listQaEvaluations",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getQaMetrics",
      ),
    ],
  });
});
