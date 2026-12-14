import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listQaScorecards } from "./list-qa-scorecards";
import { listQaScorecardsFixture } from "./list-qa-scorecards.fixture";
describe("listQaScorecards", () => {
  describeOperationContract({
    operationId: "listQuillsQaScorecards",
    operation: listQaScorecards,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listQaScorecardsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/qa/scorecards",
    statuses: [401, 403, 429],
  });
});
