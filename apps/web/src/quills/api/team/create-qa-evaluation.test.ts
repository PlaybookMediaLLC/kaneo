import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createQaEvaluation } from "./create-qa-evaluation";
import { createQaEvaluationFixture } from "./create-qa-evaluation.fixture";
describe("createQaEvaluation", () => {
  describeOperationContract({
    operationId: "createQuillsQaEvaluation",
    operation: createQaEvaluation,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        conversationId: "conversation_id_test_1",
        scorecardId: "scorecard_id_test_1",
        scores: [],
      },
    },
    response: createQaEvaluationFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/qa/evaluations",
    statuses: [401, 403, 404, 429],
  });
});
