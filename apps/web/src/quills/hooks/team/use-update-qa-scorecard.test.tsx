import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateQaScorecardFixture } from "../../api/team/update-qa-scorecard.fixture";
import { useUpdateQaScorecard } from "./use-update-qa-scorecard";
describe("useUpdateQaScorecard", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateQaScorecard,
    operationId: "updateQuillsQaScorecard",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        scorecardId: "scorecard-id_test_1",
      },
      json: {},
    },
    response: updateQaScorecardFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listQaScorecards",
      ),
    ],
  });
});
