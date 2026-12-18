import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { addQaEvaluationToEvalSuite } from "./add-qa-evaluation-to-eval-suite";
import { addQaEvaluationToEvalSuiteFixture } from "./add-qa-evaluation-to-eval-suite.fixture";
describe("addQaEvaluationToEvalSuite", () => {
  describeOperationContract({
    operationId: "addQuillsQaEvaluationToEvalSuite",
    operation: addQaEvaluationToEvalSuite,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        evaluationId: "evaluation-id_test_1",
      },
      json: {},
    },
    response: addQaEvaluationToEvalSuiteFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/qa/evaluations/evaluation-id_test_1/add-to-eval",
    statuses: [401, 403, 404, 429],
  });
});
