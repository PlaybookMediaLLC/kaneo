import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { reviewQaEvaluation } from "./review-qa-evaluation";
import { reviewQaEvaluationFixture } from "./review-qa-evaluation.fixture";
describe("reviewQaEvaluation", () => {
  describeOperationContract({
    operationId: "reviewQuillsQaEvaluation",
    operation: reviewQaEvaluation,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        evaluationId: "evaluation-id_test_1",
      },
      json: { reviewStatus: "reviewed" },
    },
    response: reviewQaEvaluationFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/qa/evaluations/evaluation-id_test_1/review",
    statuses: [401, 403, 404, 429],
  });
});
