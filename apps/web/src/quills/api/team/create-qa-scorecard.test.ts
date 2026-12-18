import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createQaScorecard } from "./create-qa-scorecard";
import { createQaScorecardFixture } from "./create-qa-scorecard.fixture";
describe("createQaScorecard", () => {
  describeOperationContract({
    operationId: "createQuillsQaScorecard",
    operation: createQaScorecard,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value", criteria: [] },
    },
    response: createQaScorecardFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/qa/scorecards",
    statuses: [401, 403, 409, 429],
  });
});
