import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteQaScorecard } from "./delete-qa-scorecard";
import { deleteQaScorecardFixture } from "./delete-qa-scorecard.fixture";
describe("deleteQaScorecard", () => {
  describeOperationContract({
    operationId: "deleteQuillsQaScorecard",
    operation: deleteQaScorecard,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        scorecardId: "scorecard-id_test_1",
      },
    },
    response: deleteQaScorecardFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/assistant/qa/scorecards/scorecard-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
