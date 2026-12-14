import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateQaScorecard } from "./update-qa-scorecard";
import { updateQaScorecardFixture } from "./update-qa-scorecard.fixture";
describe("updateQaScorecard", () => {
  describeOperationContract({
    operationId: "updateQuillsQaScorecard",
    operation: updateQaScorecard,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        scorecardId: "scorecard-id_test_1",
      },
      json: {},
    },
    response: updateQaScorecardFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/assistant/qa/scorecards/scorecard-id_test_1",
    statuses: [401, 403, 404, 409, 429],
  });
});
